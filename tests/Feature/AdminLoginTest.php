<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AdminLoginTest extends TestCase
{
    use RefreshDatabase;

    private const STRONG = 'correct-horse-battery';

    private function admin(string $username = 'boss', string $password = self::STRONG): User
    {
        $user = User::factory()->create([
            'email' => "{$username}@admin.swapu.local",
            'password' => $password,
        ]);
        $user->forceFill(['username' => $username, 'role' => UserRole::Admin])->save();

        return $user;
    }

    private function login(string $username, string $password)
    {
        return $this->postJson('/api/auth/admin-login', ['username' => $username, 'password' => $password]);
    }

    // ---------- ล็อกอิน ----------

    public function test_admin_logs_in_and_the_token_reaches_the_admin_api(): void
    {
        $admin = $this->admin();

        $res = $this->login('boss', self::STRONG)->assertOk()->assertJsonPath('user.role', 'admin');
        $this->assertArrayNotHasKey('password', $res->json('user'));

        $this->withHeader('Authorization', 'Bearer ' . $res->json('token'))
            ->getJson('/api/admin/stats')->assertOk();
    }

    public function test_admin_token_lasts_eight_hours(): void
    {
        $this->admin();
        $this->login('boss', self::STRONG)->assertOk();

        $expires = \Illuminate\Support\Facades\DB::table('personal_access_tokens')->value('expires_at');
        $hours = now()->diffInMinutes($expires, false) / 60;
        $this->assertGreaterThan(7.9, $hours);
        $this->assertLessThan(8.1, $hours);
    }

    public function test_username_is_case_insensitive_and_trimmed(): void
    {
        $this->admin('boss');

        $this->login('  BOSS ', self::STRONG)->assertOk();
    }

    public function test_every_failure_looks_the_same(): void
    {
        $this->admin('boss');
        $student = User::factory()->create(['password' => self::STRONG]);
        $student->forceFill(['username' => 'student1'])->save(); // มีชื่อผู้ใช้และรหัสผ่าน แต่ไม่ใช่แอดมิน

        $message = 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง';
        $this->login('boss', 'wrong-password-123')->assertUnprocessable()->assertJsonPath('message', $message);
        $this->login('nobody', self::STRONG)->assertUnprocessable()->assertJsonPath('message', $message);   // ไม่มีผู้ใช้นี้
        $this->login('student1', self::STRONG)->assertUnprocessable()->assertJsonPath('message', $message); // ไม่ใช่แอดมิน
        $this->login($student->email, self::STRONG)->assertUnprocessable();                                // ใช้อีเมลแทนชื่อผู้ใช้ไม่ได้
        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_admin_without_a_password_cannot_log_in(): void
    {
        $user = User::factory()->create(['email' => 'nopass@admin.swapu.local']);
        $user->forceFill(['username' => 'nopass', 'role' => UserRole::Admin, 'password' => null])->save();

        $this->login('nopass', '')->assertUnprocessable();
        $this->login('nopass', 'anything-long-enough')->assertUnprocessable();
    }

    public function test_validation_messages_are_thai(): void
    {
        $this->postJson('/api/auth/admin-login', [])
            ->assertUnprocessable()
            ->assertJsonPath('errors.username.0', 'กรุณากรอกชื่อผู้ใช้')
            ->assertJsonPath('errors.password.0', 'กรุณากรอกรหัสผ่าน');
    }

    // ---------- กันเดารหัส ----------

    public function test_five_wrong_attempts_lock_the_account_even_for_the_right_password(): void
    {
        $this->admin('boss');
        $this->admin('other');

        for ($i = 0; $i < 5; $i++) {
            $this->login('boss', 'wrong-password-' . $i)->assertUnprocessable();
        }

        $this->login('boss', self::STRONG)->assertStatus(429);
        $this->login('other', self::STRONG)->assertOk(); // ชื่อผู้ใช้อื่นไม่โดนล็อกไปด้วย
    }

    public function test_a_successful_login_resets_the_failure_counter(): void
    {
        $this->admin('boss');

        for ($i = 0; $i < 4; $i++) {
            $this->login('boss', 'wrong-password-' . $i);
        }
        $this->login('boss', self::STRONG)->assertOk();
        for ($i = 0; $i < 4; $i++) {
            $this->login('boss', 'wrong-again-' . $i)->assertUnprocessable(); // เริ่มนับใหม่ ยังไม่ถูกล็อก
        }
    }

    // ---------- รหัสผ่านอ่อน ----------

    public function test_weak_password_works_only_on_a_local_dev_machine(): void
    {
        $this->admin('weak', 'admin');

        $this->app['env'] = 'local';
        $this->login('weak', 'admin')->assertOk();

        foreach (['testing', 'production', 'staging'] as $env) {
            $this->app['env'] = $env;
            $this->login('weak', 'admin')->assertForbidden()
                ->assertJsonPath('message', fn ($m) => str_contains($m, 'อย่างน้อย 12 ตัวอักษร'));
        }
    }

    public function test_a_strong_password_works_everywhere(): void
    {
        $this->admin();

        foreach (['local', 'production'] as $env) {
            $this->app['env'] = $env;
            $this->login('boss', self::STRONG)->assertOk();
        }
    }

    // ---------- แยกจากฝั่งนักศึกษา ----------

    public function test_the_admin_account_cannot_use_the_student_otp_flow(): void
    {
        $this->admin('boss');

        $this->postJson('/api/auth/request-otp', ['email' => 'boss@admin.swapu.local'])->assertUnprocessable();
        $this->assertDatabaseCount('otp_codes', 0);
    }

    // ================= คำสั่ง artisan =================

    public function test_create_admin_stores_a_hashed_password_and_the_admin_can_log_in(): void
    {
        $this->artisan('swapu:create-admin', ['username' => 'Newbie', '--password' => self::STRONG])->assertSuccessful();

        $user = User::where('username', 'newbie')->first();
        $this->assertSame(UserRole::Admin, $user->role);
        $this->assertNotSame(self::STRONG, $user->password);
        $this->assertTrue(Hash::check(self::STRONG, $user->password));
        $this->assertNotNull($user->email_verified_at);
        $this->login('newbie', self::STRONG)->assertOk();
    }

    public function test_create_admin_rejects_weak_passwords_outside_local_but_allows_them_locally(): void
    {
        $this->artisan('swapu:create-admin', ['username' => 'weakling', '--password' => 'admin'])->assertFailed();
        $this->assertDatabaseMissing('users', ['username' => 'weakling']);

        $this->app['env'] = 'local';
        $this->artisan('swapu:create-admin', ['username' => 'admin', '--password' => 'admin'])
            ->expectsOutputToContain('ใช้ได้เฉพาะเครื่องพัฒนา')
            ->assertSuccessful();
        $this->login('admin', 'admin')->assertOk();
    }

    public function test_create_admin_validates_the_username(): void
    {
        foreach (['ab', 'has space', 'ไทย', str_repeat('a', 51)] as $bad) {
            $this->artisan('swapu:create-admin', ['username' => $bad, '--password' => self::STRONG])->assertFailed();
        }
        $this->assertDatabaseMissing('users', ['role' => 'admin']);
    }

    public function test_create_admin_on_an_existing_admin_changes_the_password_and_signs_out_everywhere(): void
    {
        $admin = $this->admin('boss');
        $admin->createToken('old');

        $this->artisan('swapu:create-admin', ['username' => 'boss', '--password' => 'a-brand-new-password'])->assertSuccessful();

        $this->assertDatabaseCount('users', 1);
        $this->assertSame(0, $admin->tokens()->count());
        $this->login('boss', self::STRONG)->assertUnprocessable();
        $this->login('boss', 'a-brand-new-password')->assertOk();
    }

    public function test_create_admin_will_not_take_over_a_non_admin_username(): void
    {
        $student = User::factory()->create();
        $student->forceFill(['username' => 'taken'])->save();

        $this->artisan('swapu:create-admin', ['username' => 'taken', '--password' => self::STRONG])->assertFailed();
        $this->assertSame(UserRole::Student, $student->fresh()->role);
    }

    // ---------- ถอนสิทธิ์แอดมินของบัญชีนักศึกษา ----------

    public function test_revoke_turns_a_student_admin_into_a_regular_user_and_signs_them_out(): void
    {
        $this->admin('boss'); // มีแอดมินคนอื่นอยู่แล้ว
        $mine = User::factory()->admin()->create();
        $mine->createToken('web');

        $this->artisan('swapu:make-admin', ['email' => $mine->email, '--revoke' => true])->assertSuccessful();

        $this->assertSame(UserRole::Student, $mine->fresh()->role);
        $this->assertSame(0, $mine->tokens()->count());
    }

    public function test_revoke_refuses_to_remove_the_last_admin(): void
    {
        $only = User::factory()->admin()->create();

        $this->artisan('swapu:make-admin', ['email' => $only->email, '--revoke' => true])->assertFailed();

        $this->assertSame(UserRole::Admin, $only->fresh()->role);
    }

    public function test_revoking_someone_who_is_not_an_admin_is_harmless(): void
    {
        $this->admin('boss');
        $student = User::factory()->create();

        $this->artisan('swapu:make-admin', ['email' => $student->email, '--revoke' => true])->assertSuccessful();

        $this->assertSame(UserRole::Student, $student->fresh()->role);
    }
}
