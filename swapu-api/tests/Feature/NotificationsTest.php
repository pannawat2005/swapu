<?php

namespace Tests\Feature;

use App\Enums\RentalStatus;
use App\Models\CreditOrder;
use App\Models\CreditPackage;
use App\Models\Product;
use App\Models\Rental;
use App\Models\User;
use App\Models\UserNotification;
use App\Services\RentalService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class NotificationsTest extends TestCase
{
    use RefreshDatabase;

    private User $owner;
    private User $renter;
    private Product $product;

    protected function setUp(): void
    {
        parent::setUp();

        $this->owner = User::factory()->create();
        $this->renter = User::factory()->create();
        $this->product = Product::factory()->forRent()->for($this->owner, 'owner')->create([
            'rent_price_per_day' => 100,
            'deposit' => 500,
        ]);
    }

    private function day(int $offset): string
    {
        return now(RentalService::TIMEZONE)->addDays($offset)->toDateString();
    }

    private function rental(RentalStatus $status, int $from, int $to): Rental
    {
        return Rental::factory()->status($status)->between($this->day($from), $this->day($to))->create([
            'product_id' => $this->product->id,
            'renter_id' => $this->renter->id,
        ]);
    }

    private function types(User $user): array
    {
        return UserNotification::where('user_id', $user->id)->pluck('type')->all();
    }

    // ---------- เหตุการณ์ในระบบ ----------

    public function test_a_rental_request_notifies_the_owner_only(): void
    {
        Sanctum::actingAs($this->renter);
        $this->postJson("/api/products/{$this->product->id}/rentals", [
            'start_date' => $this->day(2), 'end_date' => $this->day(4),
        ])->assertCreated();

        $this->assertSame(['rental_request'], $this->types($this->owner));
        $this->assertSame([], $this->types($this->renter));
    }

    public function test_approving_and_rejecting_notify_the_renter(): void
    {
        $approved = $this->rental(RentalStatus::Pending, 2, 4);
        $rejected = $this->rental(RentalStatus::Pending, 10, 12);

        Sanctum::actingAs($this->owner);
        $this->postJson("/api/rentals/{$approved->id}/approve")->assertOk();
        $this->postJson("/api/rentals/{$rejected->id}/reject")->assertOk();

        $this->assertEqualsCanonicalizing(['rental_approve', 'rental_reject'], $this->types($this->renter));
        $this->assertSame([], $this->types($this->owner));
    }

    public function test_the_renter_cancelling_notifies_the_owner(): void
    {
        $rental = $this->rental(RentalStatus::Pending, 2, 4);

        Sanctum::actingAs($this->renter);
        $this->postJson("/api/rentals/{$rental->id}/cancel")->assertOk();

        $this->assertSame(['rental_cancel'], $this->types($this->owner));
    }

    public function test_a_forbidden_action_sends_nothing(): void
    {
        $rental = $this->rental(RentalStatus::Pending, 2, 4);

        Sanctum::actingAs($this->renter);
        $this->postJson("/api/rentals/{$rental->id}/approve")->assertForbidden();

        $this->assertSame(0, UserNotification::count());
    }

    public function test_credit_order_decisions_notify_the_buyer(): void
    {
        $admin = User::factory()->admin()->create();
        $package = CreditPackage::first();
        $make = fn () => CreditOrder::create([
            'user_id' => $this->renter->id, 'package_id' => $package->id, 'package_name' => $package->name,
            'credits' => $package->credits, 'amount' => $package->price,
            'reference' => 'SW' . random_int(100000, 999999), 'status' => CreditOrder::PENDING,
        ]);

        Sanctum::actingAs($admin);
        $this->postJson("/api/admin/credit-orders/{$make()->id}/approve")->assertOk();
        $this->postJson("/api/admin/credit-orders/{$make()->id}/reject", ['note' => 'ยอดไม่ตรง'])->assertOk();

        $this->assertEqualsCanonicalizing(['order_approved', 'order_rejected'], $this->types($this->renter));
        $this->assertStringContainsString('ยอดไม่ตรง', UserNotification::where('type', 'order_rejected')->value('body'));
    }

    // ---------- API ----------

    public function test_listing_marking_read_and_unread_count(): void
    {
        $mine = UserNotification::create(['user_id' => $this->owner->id, 'type' => 't', 'title' => 'A']);
        UserNotification::create(['user_id' => $this->owner->id, 'type' => 't', 'title' => 'B']);
        $others = UserNotification::create(['user_id' => $this->renter->id, 'type' => 't', 'title' => 'C']);

        Sanctum::actingAs($this->owner);
        $this->getJson('/api/my/summary')->assertJsonPath('unread_notifications', 2);
        $this->getJson('/api/notifications')->assertOk()->assertJsonCount(2, 'data')->assertJsonPath('data.0.title', 'B');

        $this->postJson("/api/notifications/{$mine->id}/read")->assertOk();
        $this->getJson('/api/my/summary')->assertJsonPath('unread_notifications', 1);
        $this->getJson('/api/notifications?unread=1')->assertJsonCount(1, 'data');

        $this->postJson("/api/notifications/{$others->id}/read")->assertNotFound();   // ของคนอื่นแตะไม่ได้
        $this->assertNull($others->fresh()->read_at);

        $this->postJson('/api/notifications/read-all')->assertOk();
        $this->getJson('/api/my/summary')->assertJsonPath('unread_notifications', 0);
        $this->assertNull($others->fresh()->read_at);                                  // read-all แตะเฉพาะของตัวเอง
    }

    public function test_notifications_require_login(): void
    {
        $this->getJson('/api/notifications')->assertUnauthorized();
    }

    // ---------- ตัวเตือนอัตโนมัติ ----------

    public function test_reminders_cover_expiring_listings_and_are_not_repeated(): void
    {
        $this->product->forceFill(['expires_at' => now()->addDays(2)])->save();
        $fresh = Product::factory()->for($this->owner, 'owner')->create();                  // เหลือ 30 วัน ไม่เตือน

        $this->artisan('swapu:send-reminders')->assertSuccessful();
        $this->artisan('swapu:send-reminders')->assertSuccessful();                          // รันซ้ำไม่เบิ้ล

        $this->assertSame(['listing_expiring'], $this->types($this->owner));
        $this->assertNotNull($fresh->id);
    }

    public function test_renewing_lets_the_next_expiry_be_reminded_again(): void
    {
        $this->product->forceFill(['expires_at' => now()->addDays(2)])->save();
        $this->artisan('swapu:send-reminders');

        $this->product->forceFill(['expires_at' => now()->addDays(31)])->save();
        $this->artisan('swapu:send-reminders');
        $this->assertCount(1, $this->types($this->owner));

        $this->product->forceFill(['expires_at' => now()->addDays(1)])->save();
        $this->artisan('swapu:send-reminders');
        $this->assertCount(2, $this->types($this->owner));
    }

    public function test_recently_expired_listings_are_reported_once(): void
    {
        $this->product->forceFill(['expires_at' => now()->subDay()])->save();

        $this->artisan('swapu:send-reminders');
        $this->artisan('swapu:send-reminders');

        $this->assertSame(['listing_expired'], $this->types($this->owner));
    }

    public function test_rental_pickup_tomorrow_and_overdue_reminders(): void
    {
        $this->rental(RentalStatus::Approved, 1, 3);       // รับพรุ่งนี้
        $this->rental(RentalStatus::PickedUp, -6, -2);     // เกินกำหนดคืน
        $this->rental(RentalStatus::PickedUp, -1, 2);      // ยังไม่ถึงกำหนด
        $this->rental(RentalStatus::Pending, 1, 3);        // ยังไม่ได้รับ ไม่เตือน

        $this->artisan('swapu:send-reminders')->assertSuccessful();
        $this->artisan('swapu:send-reminders')->assertSuccessful();

        $this->assertEqualsCanonicalizing(['rental_soon', 'rental_overdue'], $this->types($this->renter));
        $this->assertEqualsCanonicalizing(['rental_soon', 'rental_overdue'], $this->types($this->owner));
    }

    public function test_old_read_notifications_are_pruned_but_unread_stay(): void
    {
        $old = UserNotification::create(['user_id' => $this->owner->id, 'type' => 't', 'title' => 'old', 'read_at' => now()->subDays(61)]);
        $unread = UserNotification::create(['user_id' => $this->owner->id, 'type' => 't', 'title' => 'unread']);
        UserNotification::whereKey($unread->id)->update(['created_at' => now()->subDays(200)]);

        $this->artisan('swapu:send-reminders');

        $this->assertNull(UserNotification::find($old->id));
        $this->assertNotNull(UserNotification::find($unread->id));
    }
}
