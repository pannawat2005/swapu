<?php

namespace Tests\Feature;

use App\Models\OtpCode;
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

        $res->assertOk()->assertJsonPath('user.email', self::CANONICAL);
        $this->assertDatabaseHas('users', ['email' => self::CANONICAL]);

        $this->withHeader('Authorization', 'Bearer ' . $res->json('token'))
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
}
