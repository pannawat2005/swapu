<?php

namespace App\Http\Controllers;

use App\Enums\UserRole;
use App\Mail\OtpCodeMail;
use App\Models\OtpCode;
use App\Models\User;
use App\Support\GoogleIdToken;
use App\Support\PasswordPolicy;
use App\Support\StudentEmail;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    private const OTP_TTL_MINUTES = 10;

    private const MAX_ATTEMPTS = 5;

    private const RESEND_COOLDOWN_SECONDS = 60;

    private const MAX_PER_HOUR = 5;

    // โดเมน Google Workspace ของนักศึกษา (ตรงกับ hd ที่ LoginPage.jsx ส่งไป)
    private const GOOGLE_DOMAIN = 'email.kmutnb.ac.th';

    private const TOKEN_DAYS = 30;

    private const ADMIN_TOKEN_HOURS = 8;

    // แฮชหลอก (ของข้อความสุ่ม) ไว้ตรวจเวลาเมื่อชื่อผู้ใช้ไม่มีอยู่จริง
    private const DUMMY_HASH = '$2y$12$qcKDXgCfELvKDhtw9na/YeCsuydtXCTR0Ms4b/w/9bATwkmBTpBZC';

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

        $otp = OtpCode::create([
            'email' => $email,
            'code_hash' => $this->hashCode($code),
            'expires_at' => now()->addMinutes(self::OTP_TTL_MINUTES),
        ]);

        // ส่งไปที่อีเมลที่ผู้ใช้พิมพ์ (อาจเป็น @kmutnb.ac.th) แม้บัญชีจะเก็บเป็น @email.kmutnb.ac.th
        Mail::to($typed)->send(new OtpCodeMail($code, self::OTP_TTL_MINUTES, $otp->expires_at, $typed, $request->userAgent()));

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
                $user = new User;
                $user->name = StudentEmail::defaultName($email); // เช่น 'นักศึกษา ปี 68 · K7Q2' (ไม่ให้คนอื่นเห็นรหัสนักศึกษา)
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

        $payload = app(GoogleIdToken::class)->verify($request->input('credential'));

        if (! $payload || empty($payload['email']) || ! is_string($payload['email'])) {
            return response()->json(['message' => 'ยืนยันตัวตนกับ Google ไม่สำเร็จ'], 401);
        }

        // ตรวจที่หลังบ้านเสมอ: hd ที่ฝั่ง client ส่งไปเป็นแค่คำใบ้ให้หน้าเลือกบัญชี ผู้ใช้แก้ทิ้งได้
        // ต้องยืนยันอีเมลแล้ว และต้องเป็นบัญชี @email.kmutnb.ac.th (Workspace นักศึกษา) เท่านั้น
        // ยกเว้นอีเมลทดสอบใน TEST_EMAILS ตอน APP_ENV=local
        $raw = $this->normalizeEmail($payload['email']);
        $verified = ($payload['email_verified'] ?? false) === true || ($payload['email_verified'] ?? null) === 'true';
        $allowed = (str_ends_with($raw, '@'.self::GOOGLE_DOMAIN) && $this->isStudentEmail($raw))
            || $this->isTestEmail($raw);

        if (! $verified || ! $allowed) {
            return response()->json(['message' => 'ใช้ได้เฉพาะอีเมลนักศึกษา มจพ. เท่านั้น'], 422);
        }

        $email = $this->canonicalEmail($raw);

        $user = User::where('email', $email)->first();
        if ($user?->isSuspended()) {
            return response()->json(['message' => self::SUSPENDED_MESSAGE, 'code' => 'suspended'], 403);
        }
        if (! $user) {
            $user = new User;
            $user->name = $payload['name'] ?? StudentEmail::defaultName($email); // ชื่อจาก Google หรือ 'นักศึกษา ปี 68 · K7Q2'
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

    // บัญชีแอดมินล็อกอินด้วยชื่อผู้ใช้ + รหัสผ่าน (แยกจากบัญชีนักศึกษาที่ใช้อีเมล + OTP/Google)
    public function adminLogin(Request $request): JsonResponse
    {
        $data = $request->validate([
            'username' => ['required', 'string', 'max:50'],
            'password' => ['required', 'string', 'max:200'],
        ], [
            'username.required' => 'กรุณากรอกชื่อผู้ใช้',
            'password.required' => 'กรุณากรอกรหัสผ่าน',
        ]);

        $username = Str::lower(trim($data['username']));
        $limiterKey = 'admin-login:'.$username.'|'.$request->ip();

        // ลองผิดเกิน 5 ครั้ง รอ 5 นาที (นับแยกตามชื่อผู้ใช้ + IP กันเดารหัส)
        if (RateLimiter::tooManyAttempts($limiterKey, 5)) {
            $wait = RateLimiter::availableIn($limiterKey);

            return response()->json(['message' => "ลองผิดหลายครั้งเกินไป กรุณารออีก {$wait} วินาที"], 429);
        }

        $user = User::where('username', $username)->where('role', UserRole::Admin->value)->first();

        // ถ้าไม่พบผู้ใช้ ก็ตรวจกับแฮชหลอกให้ใช้เวลาใกล้เคียงกัน (ไม่ให้เดาได้ว่าชื่อผู้ใช้มีอยู่จริง)
        $valid = Hash::check($data['password'], $user?->password ?: self::DUMMY_HASH) && $user !== null && $user->password;

        if (! $valid) {
            RateLimiter::hit($limiterKey, 300);

            return response()->json(['message' => 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง'], 422);
        }

        // รหัสสั้นๆ อย่าง "admin" ใช้ได้เฉพาะเครื่องพัฒนา เปิดให้คนอื่นเข้าได้เมื่อไหร่ต้องเปลี่ยนก่อน
        if (! app()->environment('local') && PasswordPolicy::isWeak($data['password'])) {
            return response()->json([
                'message' => PasswordPolicy::weakMessage().' เปลี่ยนด้วยคำสั่ง php artisan swapu:create-admin '.$username,
            ], 403);
        }

        RateLimiter::clear($limiterKey);

        // โทเคนแอดมินอายุสั้นกว่านักศึกษา (8 ชั่วโมง)
        $token = $user->createToken('admin', ['*'], now()->addHours(self::ADMIN_TOKEN_HOURS))->plainTextToken;

        return response()->json(['token' => $token, 'user' => $user]);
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

        return $this->isTestEmail($email);
    }

    // อีเมลทดสอบที่ตั้งใน TEST_EMAILS ใช้ได้เฉพาะเครื่องพัฒนา (APP_ENV=local)
    private function isTestEmail(string $email): bool
    {
        return app()->environment('local')
            && in_array($email, config('swapu.test_emails', []), true);
    }

    private function hashCode(string $code): string
    {
        return hash_hmac('sha256', $code, config('app.key'));
    }
}
