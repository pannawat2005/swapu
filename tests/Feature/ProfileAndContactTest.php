<?php

namespace Tests\Feature;

use App\Enums\RentalStatus;
use App\Enums\UserRole;
use App\Models\Product;
use App\Models\Rental;
use App\Models\User;
use App\Services\RentalService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProfileAndContactTest extends TestCase
{
    use RefreshDatabase;

    // ---------- แก้โปรไฟล์ ----------

    public function test_user_updates_name_and_contact(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->patchJson('/api/me', ['name' => '  สมชาย ใจดี ', 'contact' => ' LINE: somchai '])
            ->assertOk()
            ->assertJsonPath('name', 'สมชาย ใจดี')
            ->assertJsonPath('contact', 'LINE: somchai');

        $this->assertSame('สมชาย ใจดี', $user->fresh()->name);
    }

    public function test_blank_contact_is_cleared(): void
    {
        $user = User::factory()->create(['contact' => 'เดิม']);
        Sanctum::actingAs($user);

        $this->patchJson('/api/me', ['name' => 'x', 'contact' => '   '])->assertOk()->assertJsonPath('contact', null);
        $this->assertNull($user->fresh()->contact);
    }

    public function test_profile_validation_in_thai(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->patchJson('/api/me', ['name' => ''])
            ->assertUnprocessable()
            ->assertJsonPath('errors.name.0', 'กรุณาระบุชื่อที่แสดง');
        $this->patchJson('/api/me', ['name' => 'x', 'contact' => str_repeat('ก', 101)])
            ->assertJsonValidationErrors('contact');
        $this->patchJson('/api/me', ['name' => str_repeat('a', 101)])->assertJsonValidationErrors('name');
    }

    public function test_cannot_change_email_or_role_through_profile(): void
    {
        $user = User::factory()->create();
        $email = $user->email;
        Sanctum::actingAs($user);

        $this->patchJson('/api/me', ['name' => 'x', 'email' => 'hacker@gmail.com', 'role' => 'admin', 'suspended_at' => null])
            ->assertOk();

        $fresh = $user->fresh();
        $this->assertSame($email, $fresh->email);
        $this->assertSame(UserRole::Student, $fresh->role);
    }

    public function test_profile_requires_login(): void
    {
        $this->patchJson('/api/me', ['name' => 'x'])->assertUnauthorized();
        $this->getJson('/api/my/summary')->assertUnauthorized();
    }

    // ---------- การมองเห็นช่องทางติดต่อ ----------

    private function ownerWithContact(): User
    {
        return User::factory()->create(['contact' => 'LINE: owner']);
    }

    public function test_sale_product_shows_contact_to_any_logged_in_student(): void
    {
        $product = Product::factory()->for($this->ownerWithContact(), 'owner')->create();
        Sanctum::actingAs(User::factory()->create());

        $this->getJson("/api/products/{$product->id}")
            ->assertOk()
            ->assertJsonPath('data.owner.contact', 'LINE: owner')
            ->assertJsonPath('data.owner.contact_locked', false);
    }

    public function test_sale_product_without_contact_returns_null_not_locked(): void
    {
        $product = Product::factory()->create();
        Sanctum::actingAs(User::factory()->create());

        $this->getJson("/api/products/{$product->id}")
            ->assertJsonPath('data.owner.contact', null)
            ->assertJsonPath('data.owner.contact_locked', false);
    }

    public function test_rent_product_hides_contact_from_strangers(): void
    {
        $product = Product::factory()->forRent()->for($this->ownerWithContact(), 'owner')->create();
        Sanctum::actingAs(User::factory()->create());

        $this->getJson("/api/products/{$product->id}")
            ->assertJsonPath('data.owner.contact', null)
            ->assertJsonPath('data.owner.contact_locked', true);
    }

    public function test_rent_contact_visible_to_owner_and_admin(): void
    {
        $owner = $this->ownerWithContact();
        $product = Product::factory()->forRent()->for($owner, 'owner')->create();

        Sanctum::actingAs($owner);
        $this->getJson("/api/products/{$product->id}")->assertJsonPath('data.owner.contact', 'LINE: owner');

        Sanctum::actingAs(User::factory()->admin()->create());
        $this->getJson("/api/products/{$product->id}")->assertJsonPath('data.owner.contact', 'LINE: owner');
    }

    public function test_rent_contact_unlocks_only_after_owner_approves_this_renters_request(): void
    {
        $product = Product::factory()->forRent()->for($this->ownerWithContact(), 'owner')->create();
        $renter = User::factory()->create();
        $other = User::factory()->create();
        $day = fn (int $n) => now(RentalService::TIMEZONE)->addDays($n)->toDateString();
        $rental = Rental::factory()->between($day(2), $day(3))->create([
            'product_id' => $product->id,
            'renter_id' => $renter->id,
            'status' => RentalStatus::Pending,
        ]);

        Sanctum::actingAs($renter);
        $this->getJson("/api/products/{$product->id}")->assertJsonPath('data.owner.contact', null); // ยังรออยู่

        $rental->update(['status' => RentalStatus::Approved]);
        $this->getJson("/api/products/{$product->id}")
            ->assertJsonPath('data.owner.contact', 'LINE: owner')
            ->assertJsonPath('data.owner.contact_locked', false);

        Sanctum::actingAs($other); // คนอื่นยังไม่เห็น
        $this->getJson("/api/products/{$product->id}")->assertJsonPath('data.owner.contact', null);

        Sanctum::actingAs($renter);
        $rental->update(['status' => RentalStatus::Returned]); // จบรายการแล้วกลับไปซ่อน
        $this->getJson("/api/products/{$product->id}")->assertJsonPath('data.owner.contact_locked', true);
    }

    public function test_listing_never_exposes_contact(): void
    {
        Product::factory()->for($this->ownerWithContact(), 'owner')->create();
        Sanctum::actingAs(User::factory()->create());

        $res = $this->getJson('/api/products')->assertOk();
        $this->assertArrayNotHasKey('contact', $res->json('data.0.owner'));
        $this->assertStringNotContainsString('LINE: owner', $res->getContent());
    }

    public function test_rental_shows_other_partys_contact_only_once_approved(): void
    {
        $owner = $this->ownerWithContact();
        $renter = User::factory()->create(['contact' => 'โทร 0812345678']);
        $product = Product::factory()->forRent()->for($owner, 'owner')->create();
        $rental = Rental::factory()->create([
            'product_id' => $product->id,
            'renter_id' => $renter->id,
            'status' => RentalStatus::Pending,
        ]);

        Sanctum::actingAs($renter);
        $this->getJson('/api/my/rentals')
            ->assertJsonPath('data.0.owner.contact', null)
            ->assertJsonPath('data.0.renter.contact', null);

        $rental->update(['status' => RentalStatus::Approved]);
        $this->getJson('/api/my/rentals')->assertJsonPath('data.0.owner.contact', 'LINE: owner');

        Sanctum::actingAs($owner);
        $this->getJson('/api/my/rental-requests')->assertJsonPath('data.0.renter.contact', 'โทร 0812345678');
    }

    // ---------- ตัวเลขบนเมนู ----------

    public function test_summary_counts_pending_requests_for_my_products_only(): void
    {
        $owner = User::factory()->create();
        $mine = Product::factory()->forRent()->for($owner, 'owner')->create();
        $theirs = Product::factory()->forRent()->create();
        $day = fn (int $n) => now(RentalService::TIMEZONE)->addDays($n)->toDateString();

        Rental::factory()->between($day(2), $day(3))->create(['product_id' => $mine->id]);
        Rental::factory()->between($day(5), $day(6))->create(['product_id' => $mine->id]);
        Rental::factory()->between($day(8), $day(9))->status(RentalStatus::Approved)->create(['product_id' => $mine->id]);
        Rental::factory()->between($day(-5), $day(-3))->create(['product_id' => $mine->id]); // เลยวันแล้ว ไม่นับ
        Rental::factory()->create(['product_id' => $theirs->id]);                              // ของคนอื่น ไม่นับ

        Sanctum::actingAs($owner);
        $this->getJson('/api/my/summary')->assertOk()->assertJsonPath('pending_requests', 2);

        Sanctum::actingAs(User::factory()->create());
        $this->getJson('/api/my/summary')->assertJsonPath('pending_requests', 0);
    }
}
