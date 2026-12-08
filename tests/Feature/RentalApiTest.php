<?php

namespace Tests\Feature;

use App\Enums\ProductStatus;
use App\Enums\RentalStatus;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\Product;
use App\Models\Rental;
use App\Models\User;
use App\Models\UserBlock;
use App\Models\UserNotification;
use App\Services\RentalService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RentalApiTest extends TestCase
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

    private function request(int $from, int $to, ?Product $product = null)
    {
        return $this->postJson('/api/products/' . ($product ?? $this->product)->id . '/rentals', [
            'start_date' => $this->day($from),
            'end_date' => $this->day($to),
        ]);
    }

    private function rental(RentalStatus $status, int $from = 2, int $to = 4, ?User $renter = null): Rental
    {
        return Rental::factory()->status($status)->between($this->day($from), $this->day($to))->create([
            'product_id' => $this->product->id,
            'renter_id' => ($renter ?? $this->renter)->id,
        ]);
    }

    // ---------- คำนวณราคา ----------

    public function test_quote_counts_both_end_days_and_adds_deposit(): void
    {
        Sanctum::actingAs($this->renter);

        $this->postJson("/api/products/{$this->product->id}/rentals/quote", [
            'start_date' => $this->day(2), 'end_date' => $this->day(4),
        ])->assertOk()
            ->assertJsonPath('days', 3)
            ->assertJsonPath('price_per_day', 100)
            ->assertJsonPath('rent_total', 300)
            ->assertJsonPath('deposit', 500)
            ->assertJsonPath('total_amount', 800)
            ->assertJsonPath('available', true);
    }

    public function test_one_day_rental_is_one_day(): void
    {
        Sanctum::actingAs($this->renter);

        $this->postJson("/api/products/{$this->product->id}/rentals/quote", [
            'start_date' => $this->day(1), 'end_date' => $this->day(1),
        ])->assertOk()->assertJsonPath('days', 1)->assertJsonPath('total_amount', 600);
    }

    public function test_quote_reports_unavailable_when_dates_are_taken(): void
    {
        $this->rental(RentalStatus::Approved, 3, 5, User::factory()->create());
        Sanctum::actingAs($this->renter);

        $this->postJson("/api/products/{$this->product->id}/rentals/quote", [
            'start_date' => $this->day(5), 'end_date' => $this->day(6),
        ])->assertOk()->assertJsonPath('available', false);
    }

    // ---------- ขอจอง ----------

    public function test_renter_creates_pending_request_with_snapshot_prices(): void
    {
        Sanctum::actingAs($this->renter);

        $this->request(2, 4)
            ->assertCreated()
            ->assertJsonPath('data.status', 'pending')
            ->assertJsonPath('data.total_amount', 800)
            ->assertJsonPath('data.renter.id', $this->renter->id)
            ->assertJsonPath('data.owner.id', $this->owner->id)
            ->assertJsonPath('data.actions', ['cancel']);

        // แก้ราคาสินค้าทีหลัง ไม่กระทบรายการที่จองไปแล้ว
        $this->product->update(['rent_price_per_day' => 999, 'deposit' => 9999]);
        $rental = Rental::first();
        $this->assertSame(100, $rental->price_per_day);
        $this->assertSame(800, $rental->total_amount);
    }

    public function test_cannot_rent_own_product(): void
    {
        Sanctum::actingAs($this->owner);

        $this->request(2, 4)->assertUnprocessable()->assertJsonValidationErrors('start_date');
        $this->assertDatabaseCount('rentals', 0);
    }

    public function test_cannot_rent_sale_or_closed_product(): void
    {
        Sanctum::actingAs($this->renter);

        $sale = Product::factory()->create();
        $this->request(2, 4, $sale)->assertUnprocessable();

        $this->product->update(['status' => ProductStatus::Closed]);
        $this->request(2, 4)->assertUnprocessable();
    }

    public function test_date_validation(): void
    {
        Sanctum::actingAs($this->renter);
        $url = "/api/products/{$this->product->id}/rentals";

        $this->postJson($url, [])->assertJsonValidationErrors(['start_date', 'end_date']);
        $this->request(-1, 2)->assertJsonValidationErrors('start_date');          // ย้อนหลัง
        $this->request(5, 3)->assertJsonValidationErrors('end_date');             // คืนก่อนเริ่ม
        $this->request(1, 31)->assertJsonValidationErrors('end_date');            // 31 วัน เกิน 30
        $this->postJson($url, ['start_date' => 'abc', 'end_date' => 'def'])->assertUnprocessable();
        $this->assertDatabaseCount('rentals', 0);

        $this->request(1, 30)->assertCreated();                                    // 30 วันพอดี ผ่าน
    }

    public function test_today_is_allowed_as_start_date(): void
    {
        Sanctum::actingAs($this->renter);

        $this->request(0, 1)->assertCreated();
    }

    public function test_validation_messages_are_thai(): void
    {
        Sanctum::actingAs($this->renter);

        $this->request(-1, 2)->assertJsonPath('errors.start_date.0', 'เลือกวันที่ย้อนหลังไม่ได้');
        $this->request(5, 3)->assertJsonPath('errors.end_date.0', 'วันที่คืนของต้องไม่ก่อนวันที่เริ่มเช่า');
    }

    public function test_cannot_request_dates_already_approved_for_someone_else(): void
    {
        $this->rental(RentalStatus::Approved, 3, 5, User::factory()->create());
        Sanctum::actingAs($this->renter);

        $this->request(5, 7)->assertUnprocessable()->assertJsonValidationErrors('start_date');
        $this->request(6, 7)->assertCreated(); // วันถัดจากช่วงที่ถูกจอง ว่าง
    }

    public function test_pending_requests_do_not_block_dates(): void
    {
        $this->rental(RentalStatus::Pending, 3, 5, User::factory()->create());
        Sanctum::actingAs($this->renter);

        $this->request(3, 5)->assertCreated();
    }

    public function test_rejected_cancelled_and_returned_do_not_block_dates(): void
    {
        foreach ([RentalStatus::Rejected, RentalStatus::Cancelled, RentalStatus::Returned] as $status) {
            $this->rental($status, 3, 5, User::factory()->create());
        }
        Sanctum::actingAs($this->renter);

        $this->request(3, 5)->assertCreated();
    }

    public function test_same_renter_cannot_request_overlapping_dates_twice(): void
    {
        Sanctum::actingAs($this->renter);

        $this->request(2, 4)->assertCreated();
        $this->request(4, 6)->assertUnprocessable();
        $this->request(5, 6)->assertCreated();
    }

    public function test_availability_lists_only_future_occupying_ranges(): void
    {
        $other = User::factory()->create();
        $this->rental(RentalStatus::Approved, 3, 5, $other);
        $this->rental(RentalStatus::PickedUp, 10, 12, $other);
        $this->rental(RentalStatus::Pending, 20, 22, $other);
        $this->rental(RentalStatus::Rejected, 30, 32, $other);
        $this->rental(RentalStatus::Approved, -10, -8, $other); // ผ่านไปแล้ว
        Sanctum::actingAs($this->renter);

        $this->getJson("/api/products/{$this->product->id}/availability")
            ->assertOk()
            ->assertJsonCount(2, 'booked')
            ->assertJsonPath('booked.0.start_date', $this->day(3))
            ->assertJsonPath('booked.1.end_date', $this->day(12))
            ->assertJsonPath('max_days', 30);
    }

    // ---------- เปลี่ยนสถานะ ----------

    public function test_full_happy_path(): void
    {
        $rental = $this->rental(RentalStatus::Pending);
        $url = fn (string $action) => "/api/rentals/{$rental->id}/{$action}";

        Sanctum::actingAs($this->owner);
        $this->postJson($url('approve'))->assertOk()->assertJsonPath('data.status', 'approved')
            ->assertJsonPath('data.actions', ['pickup', 'cancel']);
        $this->postJson($url('pickup'))->assertOk()->assertJsonPath('data.status', 'picked_up')
            ->assertJsonPath('data.actions', ['return']);
        $this->postJson($url('return'))->assertOk()->assertJsonPath('data.status', 'returned')
            ->assertJsonPath('data.actions', []);
    }

    public function test_owner_can_reject_and_renter_can_cancel_pending(): void
    {
        $a = $this->rental(RentalStatus::Pending, 2, 3);
        $b = $this->rental(RentalStatus::Pending, 6, 7);

        Sanctum::actingAs($this->owner);
        $this->postJson("/api/rentals/{$a->id}/reject")->assertOk()->assertJsonPath('data.status', 'rejected');

        Sanctum::actingAs($this->renter);
        $this->postJson("/api/rentals/{$b->id}/cancel")->assertOk()->assertJsonPath('data.status', 'cancelled');
    }

    public function test_either_side_can_cancel_after_approval_but_not_after_pickup(): void
    {
        $approved = $this->rental(RentalStatus::Approved, 2, 3);
        $pickedUp = $this->rental(RentalStatus::PickedUp, 6, 7);

        Sanctum::actingAs($this->renter);
        $this->postJson("/api/rentals/{$approved->id}/cancel")->assertOk();
        $this->postJson("/api/rentals/{$pickedUp->id}/cancel")->assertForbidden();

        Sanctum::actingAs($this->owner);
        $this->postJson("/api/rentals/{$pickedUp->id}/cancel")->assertForbidden();
    }

    public function test_renter_cannot_approve_pickup_or_return(): void
    {
        $pending = $this->rental(RentalStatus::Pending, 2, 3);
        $approved = $this->rental(RentalStatus::Approved, 6, 7);
        $pickedUp = $this->rental(RentalStatus::PickedUp, 10, 11);
        Sanctum::actingAs($this->renter);

        $this->postJson("/api/rentals/{$pending->id}/approve")->assertForbidden();
        $this->postJson("/api/rentals/{$pending->id}/reject")->assertForbidden();
        $this->postJson("/api/rentals/{$approved->id}/pickup")->assertForbidden();
        $this->postJson("/api/rentals/{$pickedUp->id}/return")->assertForbidden();
        $this->assertSame(RentalStatus::Pending, $pending->fresh()->status);
    }

    public function test_strangers_cannot_act_or_view(): void
    {
        $rental = $this->rental(RentalStatus::Pending);
        Sanctum::actingAs(User::factory()->create());

        $this->postJson("/api/rentals/{$rental->id}/approve")->assertForbidden();
        $this->postJson("/api/rentals/{$rental->id}/cancel")->assertForbidden();
        $this->getJson("/api/rentals/{$rental->id}")->assertForbidden();
    }

    public function test_invalid_transitions_are_rejected(): void
    {
        $pending = $this->rental(RentalStatus::Pending, 2, 3);
        $returned = $this->rental(RentalStatus::Returned, 6, 7);
        Sanctum::actingAs($this->owner);

        $this->postJson("/api/rentals/{$pending->id}/pickup")->assertForbidden();   // ข้ามขั้น
        $this->postJson("/api/rentals/{$pending->id}/return")->assertForbidden();
        $this->postJson("/api/rentals/{$returned->id}/approve")->assertForbidden(); // จบแล้ว
        $this->postJson("/api/rentals/{$pending->id}/hack")->assertNotFound();      // action แปลก
    }

    public function test_approving_auto_rejects_overlapping_pending_requests(): void
    {
        $other = User::factory()->create();
        $winner = $this->rental(RentalStatus::Pending, 3, 5);
        $overlap = $this->rental(RentalStatus::Pending, 5, 7, $other);
        $apart = $this->rental(RentalStatus::Pending, 9, 10, $other);

        Sanctum::actingAs($this->owner);
        $this->postJson("/api/rentals/{$winner->id}/approve")->assertOk();

        $this->assertSame(RentalStatus::Approved, $winner->fresh()->status);
        $this->assertSame(RentalStatus::Rejected, $overlap->fresh()->status);
        $this->assertSame(RentalStatus::Pending, $apart->fresh()->status);
    }

    public function test_cannot_approve_when_dates_were_taken_meanwhile(): void
    {
        $pending = $this->rental(RentalStatus::Pending, 3, 5);
        // ถูกรับไปแล้วโดยไม่ผ่านการปฏิเสธอัตโนมัติ (จำลองข้อมูลที่ค้างมาก่อน)
        $this->rental(RentalStatus::Approved, 4, 6, User::factory()->create());
        Sanctum::actingAs($this->owner);

        $this->postJson("/api/rentals/{$pending->id}/approve")->assertUnprocessable();
        $this->assertSame(RentalStatus::Pending, $pending->fresh()->status);
    }

    // ---------- รายการของฉัน ----------

    public function test_lists_for_renter_and_owner(): void
    {
        $this->rental(RentalStatus::Pending, 2, 3);
        $this->rental(RentalStatus::Pending, 6, 7, User::factory()->create());
        $mineOnOtherProduct = Rental::factory()->create(['renter_id' => $this->renter->id]);

        Sanctum::actingAs($this->renter);
        $this->getJson('/api/my/rentals')->assertOk()->assertJsonCount(2, 'data');

        Sanctum::actingAs($this->owner);
        $res = $this->getJson('/api/my/rental-requests')->assertOk()->assertJsonCount(2, 'data');
        $this->assertNotContains($mineOnOtherProduct->id, collect($res->json('data'))->pluck('id')->all());

        Sanctum::actingAs(User::factory()->create());
        $this->getJson('/api/my/rental-requests')->assertJsonCount(0, 'data');
    }

    public function test_owner_still_sees_requests_for_a_deleted_product(): void
    {
        $this->rental(RentalStatus::Approved);
        $this->product->delete();
        Sanctum::actingAs($this->owner);

        $this->getJson('/api/my/rental-requests')->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.product.deleted', true);
    }

    // ---------- ทำรายการเช่าผ่านแชท ----------

    public function test_request_opens_chat_with_system_message_and_notifies_owner_with_chat_link(): void
    {
        Sanctum::actingAs($this->renter);

        $res = $this->request(2, 4)->assertCreated();
        $room = Conversation::where('product_id', $this->product->id)->where('buyer_id', $this->renter->id)->firstOrFail();

        $res->assertJsonPath('data.conversation_id', $room->id);
        $message = Message::where('conversation_id', $room->id)->sole();
        $this->assertSame(Message::SYSTEM, $message->type);
        $this->assertStringContainsString('(3 วัน)', $message->body);
        $this->assertStringContainsString('รวม ฿800', $message->body);
        $this->assertNotNull($room->fresh()->last_message_at);
        $this->assertSame("/chats/{$room->id}", UserNotification::where('user_id', $this->owner->id)->sole()->url);
    }

    public function test_request_reuses_existing_chat_room(): void
    {
        $room = Conversation::create(['product_id' => $this->product->id, 'buyer_id' => $this->renter->id]);
        Sanctum::actingAs($this->renter);

        $this->request(2, 4)->assertCreated()->assertJsonPath('data.conversation_id', $room->id);
        $this->assertDatabaseCount('conversations', 1);
    }

    public function test_request_between_blocked_users_still_works_without_chat(): void
    {
        UserBlock::create(['blocker_id' => $this->owner->id, 'blocked_id' => $this->renter->id]);
        Sanctum::actingAs($this->renter);

        $this->request(2, 4)->assertCreated()->assertJsonPath('data.conversation_id', null);
        $this->assertDatabaseCount('conversations', 0);
        $this->assertSame('/rentals?tab=requests', UserNotification::where('user_id', $this->owner->id)->sole()->url);
    }

    public function test_each_action_posts_a_system_message_in_the_chat(): void
    {
        Sanctum::actingAs($this->renter);
        $id = $this->request(2, 4)->json('data.id');
        $room = Conversation::sole();

        Sanctum::actingAs($this->owner);
        foreach (['approve', 'pickup', 'return'] as $action) {
            $this->postJson("/api/rentals/{$id}/{$action}")->assertOk();
        }

        $bodies = Message::where('conversation_id', $room->id)->orderBy('id')->pluck('body');
        $this->assertCount(4, $bodies);
        $this->assertStringContainsString('รับคำขอเช่า', $bodies[1]);
        $this->assertStringContainsString('ส่งมอบของแล้ว', $bodies[2]);
        $this->assertStringContainsString('ได้รับของคืนแล้ว', $bodies[3]);
        $this->assertSame("/chats/{$room->id}", UserNotification::where('user_id', $this->renter->id)->latest('id')->first()->url);
    }

    public function test_auto_rejected_requests_get_a_message_in_their_own_chat(): void
    {
        $other = User::factory()->create();
        Sanctum::actingAs($other);
        $this->request(3, 5)->assertCreated();
        Sanctum::actingAs($this->renter);
        $id = $this->request(2, 4)->json('data.id');

        Sanctum::actingAs($this->owner);
        $this->postJson("/api/rentals/{$id}/approve")->assertOk();

        $otherRoom = Conversation::where('buyer_id', $other->id)->sole();
        $this->assertStringContainsString('ปฏิเสธอัตโนมัติ', Message::where('conversation_id', $otherRoom->id)->latest('id')->first()->body);
    }

    public function test_chat_room_shows_rental_cards_with_actions_for_each_side(): void
    {
        Sanctum::actingAs($this->renter);
        $this->request(2, 4)->assertCreated();
        $room = Conversation::sole();

        $this->getJson("/api/conversations/{$room->id}")->assertOk()
            ->assertJsonCount(1, 'rentals')
            ->assertJsonPath('rentals.0.status', 'pending')
            ->assertJsonPath('rentals.0.actions', ['cancel']);

        Sanctum::actingAs($this->owner);
        $this->getJson("/api/conversations/{$room->id}")->assertOk()
            ->assertJsonPath('rentals.0.actions', ['approve', 'reject']);
    }

    public function test_finished_rentals_leave_the_chat_card_once_reviewed(): void
    {
        $rental = $this->rental(RentalStatus::Returned);
        $this->rental(RentalStatus::Cancelled, 6, 7);
        $room = Conversation::create(['product_id' => $this->product->id, 'buyer_id' => $this->renter->id]);
        Sanctum::actingAs($this->renter);

        $this->getJson("/api/conversations/{$room->id}")->assertJsonCount(1, 'rentals')
            ->assertJsonPath('rentals.0.can_review', true);

        $this->postJson("/api/rentals/{$rental->id}/review", ['rating' => 5])->assertCreated();
        $this->getJson("/api/conversations/{$room->id}")->assertJsonCount(0, 'rentals');
    }

    public function test_sale_chat_has_no_rental_cards(): void
    {
        $sale = Product::factory()->for($this->owner, 'owner')->create();
        $room = Conversation::create(['product_id' => $sale->id, 'buyer_id' => $this->renter->id]);
        Sanctum::actingAs($this->renter);

        $this->getJson("/api/conversations/{$room->id}")->assertOk()->assertJsonCount(0, 'rentals');
    }

    public function test_routes_require_login(): void
    {
        $rental = $this->rental(RentalStatus::Pending);

        $this->getJson('/api/my/rentals')->assertUnauthorized();
        $this->getJson("/api/products/{$this->product->id}/availability")->assertUnauthorized();
        $this->postJson("/api/rentals/{$rental->id}/approve")->assertUnauthorized();
        $this->postJson("/api/products/{$this->product->id}/rentals", [])->assertUnauthorized();
    }
}
