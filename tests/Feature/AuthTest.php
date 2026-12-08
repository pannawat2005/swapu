<?php

namespace Tests\Feature;

use App\Mail\OtpCodeMail;
use App\Models\OtpCode;
use App\Support\GoogleIdToken;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    private const STUDENT = 's6806021411163@kmutnb.ac.th';

    // ในระบบเก็บเป็นโดเมน email.kmutnb.ac.th เสมอ
    private const CANONICAL = 's6806021411163@email.kmutnb.ac.th';

    public static function invalidEmails(): array
    {
        return [
            'gmail' => ['a@gmail.com'],
            'other subdomain' => ['s6806021411163@mail.kmutnb.ac.th'],
            'lookalike domain' => ['s6806021411163@kmutnb.ac.th.evil.com'],
            'staff' => ['somchai.s@kmutnb.ac.th'],
            'too short' => ['s680602141@kmutnb.ac.th'],
            'too long' => ['s68060214111633@kmutnb.ac.th'],
        ];
    }

    #[DataProvider('invalidEmails')]
    public function test_request_otp_rejects_non_student_email(string $email): void
    {
        Mail::fake();

        $this->postJson('/api/auth/request-otp', ['email' => $email])->assertStatus(422);

        $this->assertDatabaseCount('otp_codes', 0);
    }

    public function test_request_otp_accepts_student_email_case_insensitively(): void
    {
        $this->postJson('/api/auth/request-otp', ['email' => ' S6806021411163@KMUTNB.AC.TH '])
            ->assertOk();

        $this->assertDatabaseHas('otp_codes', ['email' => self::CANONICAL]);
    }

    public function test_request_otp_sends_html_mail_with_the_code_to_the_typed_address(): void
    {
        Mail::fake();

        $chromeMac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
        $this->withHeader('User-Agent', $chromeMac)
            ->postJson('/api/auth/request-otp', ['email' => 's6806021411163@kmutnb.ac.th'])->assertOk();

        Mail::assertSent(OtpCodeMail::class, function (OtpCodeMail $mail) {
            $this->assertMatchesRegularExpression('/^\d{6}$/', $mail->code);
            $this->assertSame("{$mail->code} คือรหัสเข้าสู่ระบบ SwapU", $mail->envelope()->subject);
            // รหัสที่ส่งต้องตรงกับที่บันทึกไว้ (ใช้ล็อกอินได้จริง)
            $this->assertSame(hash_hmac('sha256', $mail->code, config('app.key')), OtpCode::sole()->code_hash);

            $html = $mail->render();
            // รหัสเป็นตัวเลขติดกันใน element เดียว
            $this->assertStringContainsString('>'.$mail->code.'</span>', $html);
            $this->assertStringContainsString('font-variant-numeric:tabular-nums', $html);
            // ข้อความไทยมี &#8203; ระหว่างคำ และ word-break: keep-all
            $this->assertStringContainsString('ไม่&#8203;ได้&#8203;ขอ&#8203;รหัส&#8203;นี้?', $html);
            $this->assertStringContainsString('word-break:keep-all', $html);
            // อีเมลถูกแทรก &#8203; หน้า @ ไม่ให้กลายเป็นลิงก์
            $this->assertStringContainsString('s6806021411163&#8203;@kmutnb&#8203;.ac&#8203;.th', $html);
            $this->assertStringNotContainsString('s6806021411163@kmutnb.ac.th', $html);
            // เวลา/วันที่ติดกันด้วย &nbsp;
            $this->assertMatchesRegularExpression('/เวลา&nbsp;\d{2}:\d{2}&nbsp;น\./', $html);
            $this->assertMatchesRegularExpression('/\d{1,2}&nbsp;[ก-๙.]+&nbsp;25\d\d/', $html);

            $plain = str_replace('&#8203;', '', $html);
            $this->assertStringContainsString('ไม่ได้ขอรหัสนี้? ไม่ต้องทำอะไร และอย่าส่งรหัสให้ใคร แม้แต่ทีมงาน SwapU', $plain);
            $this->assertStringContainsString('Chrome บน macOS', $plain);

            // ฉบับข้อความล้วนไม่มี &#8203; และมีอีเมลเต็ม
            $mail->assertSeeInText($mail->code);
            $mail->assertSeeInText('s6806021411163@kmutnb.ac.th');
            $mail->assertDontSeeInText('&#8203;');

            return $mail->hasTo('s6806021411163@kmutnb.ac.th');
        });
    }

    public function test_email_domain_variant_is_accepted(): void
    {
        $this->postJson('/api/auth/request-otp', ['email' => 's6806021411163@email.kmutnb.ac.th'])->assertOk();

        $this->assertDatabaseHas('otp_codes', ['email' => self::CANONICAL]);
    }

    public function test_both_domains_log_into_the_same_account(): void
    {
        $this->seedOtp('111111');
        $this->postJson('/api/auth/verify-otp', ['email' => self::STUDENT, 'code' => '111111'])->assertOk();

        OtpCode::query()->delete();
        $this->seedOtp('222222');
        $this->postJson('/api/auth/verify-otp', ['email' => self::CANONICAL, 'code' => '222222'])->assertOk();

        $this->assertDatabaseCount('users', 1);
    }

    public function test_request_otp_has_resend_cooldown(): void
    {
        $this->postJson('/api/auth/request-otp', ['email' => self::STUDENT])->assertOk();
        $this->postJson('/api/auth/request-otp', ['email' => self::STUDENT])->assertStatus(429);
    }

    public function test_verify_otp_logs_in_and_creates_user(): void
    {
        $this->seedOtp('123456');

        $res = $this->postJson('/api/auth/verify-otp', ['email' => self::STUDENT, 'code' => '123456']);

        $res->assertOk()->assertJsonPath('user.email', self::CANONICAL)
;
        // ชื่อเริ่มต้นไม่ใช้รหัสนักศึกษา: ปีที่เข้า + รหัสสุ่ม
        $this->assertMatchesRegularExpression('/^นักศึกษา ปี 68 · [A-Z2-9]{4}$/u', $res->json('user.name'));
        $this->assertDatabaseHas('users', ['email' => self::CANONICAL]);

        $this->withHeader('Authorization', 'Bearer '.$res->json('token'))
            ->getJson('/api/me')
            ->assertOk()
            ->assertJsonPath('email', self::CANONICAL);
    }

    public function test_verify_otp_rejects_wrong_code_and_counts_attempts(): void
    {
        $this->seedOtp('123456');

        $this->postJson('/api/auth/verify-otp', ['email' => self::STUDENT, 'code' => '000000'])
            ->assertStatus(422);

        $this->assertSame(1, OtpCode::first()->attempts);
        $this->assertDatabaseCount('users', 0);
    }

    public function test_verify_otp_locks_after_max_attempts(): void
    {
        $this->seedOtp('123456', ['attempts' => 5]);

        $this->postJson('/api/auth/verify-otp', ['email' => self::STUDENT, 'code' => '123456'])
            ->assertStatus(429);
    }

    public function test_verify_otp_rejects_expired_and_reused_code(): void
    {
        $this->seedOtp('123456', ['expires_at' => now()->subMinute()]);
        $this->postJson('/api/auth/verify-otp', ['email' => self::STUDENT, 'code' => '123456'])
            ->assertStatus(422);

        OtpCode::query()->delete();
        $this->seedOtp('654321');
        $this->postJson('/api/auth/verify-otp', ['email' => self::STUDENT, 'code' => '654321'])->assertOk();
        $this->postJson('/api/auth/verify-otp', ['email' => self::STUDENT, 'code' => '654321'])->assertStatus(422);
    }

    public function test_logout_revokes_token(): void
    {
        $this->seedOtp('123456');
        $token = $this->postJson('/api/auth/verify-otp', ['email' => self::STUDENT, 'code' => '123456'])
            ->json('token');

        $this->withHeader('Authorization', "Bearer $token")->postJson('/api/auth/logout')->assertOk();

        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_me_requires_authentication(): void
    {
        $this->getJson('/api/me')->assertUnauthorized();
    }

    public function test_google_login_rejects_invalid_credential(): void
    {
        $this->postJson('/api/auth/google', ['credential' => 'not-a-token'])->assertStatus(401);
    }

    // ---------- Google: หลังบ้านต้องจำกัดโดเมนเอง ไม่พึ่ง hd ฝั่ง client ----------

    private function fakeGooglePayload(array $payload): void
    {
        $this->app->instance(GoogleIdToken::class, new class($payload) extends GoogleIdToken
        {
            public function __construct(private array $payload) {}

            public function verify(string $credential): ?array
            {
                return $this->payload;
            }
        });
    }

    public function test_google_login_accepts_verified_student_workspace_email(): void
    {
        $this->fakeGooglePayload(['email' => self::CANONICAL, 'email_verified' => true, 'name' => 'Student']);

        $this->postJson('/api/auth/google', ['credential' => 'x'])
            ->assertOk()
            ->assertJsonPath('user.email', self::CANONICAL);
    }

    public static function rejectedGooglePayloads(): array
    {
        return [
            'gmail' => [['email' => 'a@gmail.com', 'email_verified' => true]],
            'kmutnb.ac.th (not student workspace)' => [['email' => self::STUDENT, 'email_verified' => true]],
            'staff on student domain' => [['email' => 'somchai@email.kmutnb.ac.th', 'email_verified' => true]],
            'lookalike domain' => [['email' => 's6806021411163@email.kmutnb.ac.th.evil.com', 'email_verified' => true]],
            'not verified' => [['email' => self::CANONICAL, 'email_verified' => false]],
            'verified missing' => [['email' => self::CANONICAL]],
        ];
    }

    #[DataProvider('rejectedGooglePayloads')]
    public function test_google_login_rejects_non_student_or_unverified(array $payload): void
    {
        $this->fakeGooglePayload($payload);

        $this->postJson('/api/auth/google', ['credential' => 'x'])
            ->assertStatus(422)
            ->assertJsonPath('message', 'ใช้ได้เฉพาะอีเมลนักศึกษา มจพ. เท่านั้น');

        $this->assertDatabaseCount('users', 0);
    }

    public function test_google_login_allows_test_email_only_in_local_env(): void
    {
        config(['swapu.test_emails' => ['me@gmail.com']]);
        $this->fakeGooglePayload(['email' => 'me@gmail.com', 'email_verified' => true]);

        $this->postJson('/api/auth/google', ['credential' => 'x'])->assertStatus(422);

        $this->app['env'] = 'local';
        $this->postJson('/api/auth/google', ['credential' => 'x'])->assertOk();
    }

    // ---------- อีเมลทดสอบส่วนตัว (เฉพาะเครื่องพัฒนา) ----------

    public function test_listed_test_email_can_log_in_in_local_env(): void
    {
        $this->app['env'] = 'local';
        config(['swapu.test_emails' => ['me@gmail.com']]);

        $this->postJson('/api/auth/request-otp', ['email' => ' Me@Gmail.com '])->assertOk();
        $this->assertDatabaseHas('otp_codes', ['email' => 'me@gmail.com']);

        $this->seedOtp('123456', ['email' => 'me@gmail.com']);
        $this->postJson('/api/auth/verify-otp', ['email' => 'me@gmail.com', 'code' => '123456'])
            ->assertOk()
            ->assertJsonPath('user.email', 'me@gmail.com')
            ->assertJsonPath('user.role', 'student'); // ไม่ได้สิทธิ์เพิ่ม
    }

    public function test_unlisted_gmail_is_still_rejected_in_local_env(): void
    {
        $this->app['env'] = 'local';
        config(['swapu.test_emails' => ['me@gmail.com']]);

        $this->postJson('/api/auth/request-otp', ['email' => 'other@gmail.com'])->assertUnprocessable();
    }

    public function test_test_emails_are_ignored_outside_local_env(): void
    {
        $this->app['env'] = 'production';
        config(['swapu.test_emails' => ['me@gmail.com']]);

        $this->postJson('/api/auth/request-otp', ['email' => 'me@gmail.com'])->assertUnprocessable();
        $this->assertDatabaseCount('otp_codes', 0);
    }

    private function seedOtp(string $code, array $overrides = []): void
    {
        OtpCode::create(array_merge([
            'email' => self::CANONICAL,
            'code_hash' => hash_hmac('sha256', $code, config('app.key')),
            'expires_at' => now()->addMinutes(10),
        ], $overrides));
    }

    public function test_otp_mail_describes_common_devices(): void
    {
        $this->assertSame('Safari บน iPhone', OtpCodeMail::describeDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'));
        $this->assertSame('Chrome บน Android', OtpCodeMail::describeDevice('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36'));
        $this->assertSame('Edge บน Windows', OtpCodeMail::describeDevice('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 Edg/131.0'));
        $this->assertNull(OtpCodeMail::describeDevice(null));
        $this->assertNull(OtpCodeMail::describeDevice('curl/8.0'));
    }
}
