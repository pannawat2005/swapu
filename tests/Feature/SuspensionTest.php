<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\OtpCode;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SuspensionTest extends TestCase
{
    use RefreshDatabase;

    private function seedOtp(string $email, string $code): void
    {
        OtpCode::create([
            'email' => $email,
            'code_hash' => hash_hmac('sha256', $code, config('app.key')),
            'expires_at' => now()->addMinutes(10),
        ]);
    }

    public function test_suspended_user_cannot_use_the_api(): void
    {
        Sanctum::actingAs(User::factory()->suspended()->create());

        $this->getJson('/api/me')->assertForbidden()->assertJsonPath('code', 'suspended');
        $this->getJson('/api/products')->assertForbidden()->assertJsonPath('code', 'suspended');
        $this->postJson('/api/products', [])->assertForbidden();
    }

    public function test_suspended_user_cannot_log_in_with_otp(): void
    {
        $user = User::factory()->suspended()->create();
        $this->seedOtp($user->email, '123456');

        $this->postJson('/api/auth/verify-otp', ['email' => $user->email, 'code' => '123456'])
            ->assertForbidden()
            ->assertJsonPath('code', 'suspended');

        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_suspension_does_not_leak_without_a_valid_otp(): void
    {
        $user = User::factory()->suspended()->create();
        $this->seedOtp($user->email, '123456');

        // รหัสผิดต้องได้คำตอบเหมือนบัญชีปกติ ไม่บอกว่าถูกระงับ
        $this->postJson('/api/auth/verify-otp', ['email' => $user->email, 'code' => '000000'])
            ->assertUnprocessable();
    }

    public function test_active_user_still_logs_in(): void
    {
        $user = User::factory()->create();
        $this->seedOtp($user->email, '123456');

        $this->postJson('/api/auth/verify-otp', ['email' => $user->email, 'code' => '123456'])->assertOk();
    }

    public function test_suspended_owners_products_are_hidden_from_the_market(): void
    {
        $viewer = User::factory()->create();
        Product::factory()->create(['title' => 'ของคนปกติ']);
        Product::factory()->for(User::factory()->suspended()->create(), 'owner')->create(['title' => 'ของคนถูกระงับ']);
        Sanctum::actingAs($viewer);

        $this->getJson('/api/products')->assertJsonCount(1, 'data')->assertJsonPath('data.0.title', 'ของคนปกติ');
    }

    // ---------- คำสั่ง artisan ----------

    public function test_suspend_command_blocks_and_signs_out_everywhere(): void
    {
        $user = User::factory()->create();
        $user->createToken('a');
        $user->createToken('b');

        $this->artisan('swapu:suspend', ['email' => strtoupper($user->email)])->assertSuccessful();

        $this->assertTrue($user->fresh()->isSuspended());
        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_suspend_lift_restores_access(): void
    {
        $user = User::factory()->suspended()->create();

        $this->artisan('swapu:suspend', ['email' => $user->email, '--lift' => true])->assertSuccessful();

        $this->assertFalse($user->fresh()->isSuspended());
    }

    public function test_commands_accept_either_student_domain(): void
    {
        $user = User::factory()->create(['email' => 's6806021411163@email.kmutnb.ac.th']);

        $this->artisan('swapu:make-admin', ['email' => 's6806021411163@kmutnb.ac.th'])->assertSuccessful();

        $this->assertSame(UserRole::Admin, $user->fresh()->role);
    }

    public function test_commands_fail_for_unknown_users(): void
    {
        $this->artisan('swapu:make-admin', ['email' => 'nobody@kmutnb.ac.th'])->assertFailed();
        $this->artisan('swapu:suspend', ['email' => 'nobody@kmutnb.ac.th'])->assertFailed();
    }
}
