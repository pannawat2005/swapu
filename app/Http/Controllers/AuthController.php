<?php

namespace App\Http\Controllers;

use App\Models\OtpCode;
use App\Models\User;
use App\Support\StudentEmail;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Google\Client as GoogleClient;

class AuthController extends Controller
{
    private const OTP_TTL_MINUTES = 10;
    private const MAX_ATTEMPTS = 5;
    private const RESEND_COOLDOWN_SECONDS = 60;
    private const MAX_PER_HOUR = 5;
    private const TOKEN_DAYS = 30;
    public const SUSPENDED_MESSAGE = 'บัญชีของคุณถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ';

    public function requestOtp(Request $request): JsonResponse
    {
        $request->validate(['email' => ['required', 'email:rfc', 'max:255']]);
        $typed = $this->normalizeEmail($request->input('email'));
        $email = $this->canonicalEmail($typed);

        if (! $this->isStudentEmail($email)) {
            return response()->json([
                'message' => 'ใช้ได้เฉพาะอีเมลนักศึกษา มจพ. เท่านั้น',
            ], 422);
        }

        $latest = OtpCode::where('email', $email)->latest('id')->first();
        if ($latest && $latest->created_at->gt(now()->subSeconds(self::RESEND_COOLDOWN_SECONDS))) {
            return response()->json([
                'message' => 'ขอรหัสได้ทุก 60 วินาที กรุณารอสักครู่',
            ], 429);
        }

        $sentLastHour = OtpCode::where('email', $email)
            ->where('created_at', '>', now()->subHour())
            ->count();
        if ($sentLastHour >= self::MAX_PER_HOUR) {
            return response()->json([
                'message' => 'ขอรหัสบ่อยเกินไป กรุณาลองใหม่ภายหลัง',
            ], 429);
        }

        // ทำให้รหัสเก่าที่ยังไม่ใช้ใช้ไม่ได้
        OtpCode::where('email', $email)->whereNull('used_at')->update(['used_at' => now()]);

        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        OtpCode::create([
            'email' => $email,
            'code_hash' => $this->hashCode($code),
            'expires_at' => now()->addMinutes(self::OTP_TTL_MINUTES),
        ]);

        Mail::raw(
            "SwapU OTP: {$code}\n\nรหัสนี้ใช้ได้ " . self::OTP_TTL_MINUTES . " นาที อย่าบอกรหัสนี้กับใคร",
            fn ($m) => $m->to($typed)->subject('รหัสยืนยัน SwapU')
        );

        return response()->json([
            'message' => 'ส่งรหัสไปที่อีเมลแล้ว',
            'expires_in' => self::OTP_TTL_MINUTES * 60,
        ]);
    }

    public function verifyOtp(Request $request): JsonResponse
    {
        $request->validate([
            'email' => ['required', 'email:rfc', 'max:255'],
            'code' => ['required', 'digits:6'],
        ]);
        $email = $this->canonicalEmail($this->normalizeEmail($request->input('email')));
        $code = $request->input('code');

        if (! $this->isStudentEmail($email)) {
            return response()->json(['message' => 'ใช้ได้เฉพาะอีเมลนักศึกษา มจพ. เท่านั้น'], 422);
        }

        // ห้าม throw ใน transaction ไม่งั้นการนับ attempts จะถูก rollback
        return DB::transaction(function () use ($email, $code) {
            $otp = OtpCode::where('email', $email)
                ->whereNull('used_at')
                ->where('expires_at', '>', now())
                ->latest('id')
                ->lockForUpdate()
                ->first();

            if (! $otp) {
                return response()->json(['message' => 'รหัสไม่ถูกต้องหรือหมดอายุ'], 422);
            }

            if ($otp->attempts >= self::MAX_ATTEMPTS) {
                return response()->json(['message' => 'กรอกผิดเกินกำหนด กรุณาขอรหัสใหม่'], 429);
            }

            if (! hash_equals($otp->code_hash, $this->hashCode($code))) {
                $otp->increment('attempts');
                return response()->json(['message' => 'รหัสไม่ถูกต้องหรือหมดอายุ'], 422);
            }

            $otp->update(['used_at' => now()]);

            $user = User::where('email', $email)->first();
            if ($user?->isSuspended()) {
                return response()->json(['message' => self::SUSPENDED_MESSAGE, 'code' => 'suspended'], 403);
            }
            if (! $user) {
                $user = new User();
                $user->name = Str::before($email, '@');
                $user->email = $email;
                $user->password = Str::random(32); // ล็อกอินด้วย OTP ไม่ใช้รหัสผ่าน (cast 'hashed' จะ hash ให้เอง)
            }
            if (! $user->email_verified_at) {
                $user->email_verified_at = now();
            }
            $user->save();
            $user->refresh(); // โหลดค่าเริ่มต้นจากฐานข้อมูล (role ฯลฯ) ให้ตรงกับที่ /me ตอบ

            $token = $user->createToken('web', ['*'], now()->addDays(self::TOKEN_DAYS))->plainTextToken;

            return response()->json([
                'token' => $token,
                'user' => $user,
            ]);
        });
    }

    public function google(Request $request): JsonResponse
    {
        $request->validate(['credential' => ['required', 'string']]);

        try {
            $client = new GoogleClient(['client_id' => config('services.google.client_id')]);
            $payload = $client->verifyIdToken($request->input('credential'));
        } catch (\Throwable $e) {
            Log::warning('Google token verify failed: ' . $e->getMessage());
            $payload = false;
        }

        if (! $payload || empty($payload['email'])) {
            return response()->json(['message' => 'ยืนยันตัวตนกับ Google ไม่สำเร็จ'], 401);
        }

        if (empty($payload['email_verified'])) {
            return response()->json(['message' => 'อีเมล Google นี้ยังไม่ได้รับการยืนยัน'], 422);
        }

        $email = $this->canonicalEmail($this->normalizeEmail($payload['email']));

        if (! $this->isStudentEmail($email)) {
            return response()->json(['message' => 'ใช้ได้เฉพาะอีเมลนักศึกษา มจพ. เท่านั้น'], 422);
        }

        $user = User::where('email', $email)->first();
        if ($user?->isSuspended()) {
            return response()->json(['message' => self::SUSPENDED_MESSAGE, 'code' => 'suspended'], 403);
        }
        if (! $user) {
            $user = new User();
            $user->name = $payload['name'] ?? Str::before($email, '@');
            $user->email = $email;
            $user->password = Str::random(32);
        }
        if (! $user->email_verified_at) {
            $user->email_verified_at = now();
        }
        $user->save();
        $user->refresh(); // โหลดค่าเริ่มต้นจากฐานข้อมูล (role ฯลฯ) ให้ตรงกับที่ /me ตอบ

        $token = $user->createToken('web', ['*'], now()->addDays(self::TOKEN_DAYS))->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => $user,
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json($request->user());
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json(['message' => 'ออกจากระบบแล้ว']);
    }

    private function normalizeEmail(string $email): string
    {
        return Str::lower(trim($email));
    }

    private function canonicalEmail(string $email): string
    {
        return StudentEmail::canonical($email);
    }

    private function isStudentEmail(string $email): bool
    {
        if (preg_match(config('swapu.student_email_pattern'), $email)) {
            return true;
        }

        // อีเมลทดสอบที่ตั้งใน TEST_EMAILS ใช้ได้เฉพาะเครื่องพัฒนา (APP_ENV=local)
        return app()->environment('local')
            && in_array($email, config('swapu.test_emails', []), true);
    }

    private function hashCode(string $code): string
    {
        return hash_hmac('sha256', $code, config('app.key'));
    }
}