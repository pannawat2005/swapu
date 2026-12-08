<?php

namespace Tests\Feature;

use App\Models\Conversation;
use App\Models\Message;
use App\Models\Product;
use App\Models\User;
use App\Models\UserBlock;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ChatBlockAndReadTest extends TestCase
{
    use RefreshDatabase;

    private User $seller;
    private User $buyer;
    private Product $product;
    private Conversation $room;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');

        $this->seller = User::factory()->create();
        $this->buyer = User::factory()->create();
        $this->product = Product::factory()->for($this->seller, 'owner')->create();
        $this->room = Conversation::create(['product_id' => $this->product->id, 'buyer_id' => $this->buyer->id]);
    }

    private function say(User $from, string $body = 'สวัสดี')
    {
        Sanctum::actingAs($from);

        return $this->postJson("/api/conversations/{$this->room->id}/messages", ['body' => $body]);
    }

    // ---------- บล็อก ----------

    public function test_blocking_stops_both_sides_from_sending_in_the_existing_room(): void
    {
        $this->say($this->buyer)->assertCreated();

        Sanctum::actingAs($this->seller);
        $this->putJson("/api/users/{$this->buyer->id}/block")->assertOk()->assertJsonPath('blocked', true);

        $this->say($this->seller)->assertForbidden()->assertJsonPath('message', 'คุณบล็อกผู้ใช้นี้อยู่ เลิกบล็อกก่อนจึงจะส่งข้อความได้');
        // ผู้ถูกบล็อกส่งไม่ได้เช่นกัน และไม่ถูกบอกว่าใครบล็อก
        $this->say($this->buyer)->assertForbidden()->assertJsonPath('message', 'ส่งข้อความถึงผู้ใช้นี้ไม่ได้');
        $this->assertSame(1, Message::count());
    }

    public function test_history_stays_readable_and_the_room_reports_who_blocked(): void
    {
        $this->say($this->buyer)->assertCreated();
        Sanctum::actingAs($this->seller);
        $this->putJson("/api/users/{$this->buyer->id}/block");

        $this->getJson("/api/conversations/{$this->room->id}/messages")->assertOk()->assertJsonCount(1, 'data');
        $this->getJson("/api/conversations/{$this->room->id}")->assertJsonPath('data.blocked_by_me', true);

        Sanctum::actingAs($this->buyer);
        $this->getJson("/api/conversations/{$this->room->id}")->assertJsonPath('data.blocked_by_me', false);
    }

    public function test_unblocking_restores_messaging_and_is_idempotent(): void
    {
        Sanctum::actingAs($this->seller);
        $this->putJson("/api/users/{$this->buyer->id}/block");
        $this->putJson("/api/users/{$this->buyer->id}/block")->assertOk();
        $this->assertSame(1, UserBlock::count());

        $this->deleteJson("/api/users/{$this->buyer->id}/block")->assertOk()->assertJsonPath('blocked', false);
        $this->deleteJson("/api/users/{$this->buyer->id}/block")->assertOk();

        $this->say($this->buyer)->assertCreated();
    }

    public function test_a_blocked_buyer_cannot_open_a_new_room_with_the_blocker(): void
    {
        $other = Product::factory()->for($this->seller, 'owner')->create();
        Sanctum::actingAs($this->seller);
        $this->putJson("/api/users/{$this->buyer->id}/block");

        Sanctum::actingAs($this->buyer);
        $this->postJson("/api/products/{$other->id}/conversations")->assertUnprocessable()->assertJsonValidationErrors('product');
        $this->assertSame(1, Conversation::count());
    }

    public function test_blocking_yourself_or_an_admin_is_refused(): void
    {
        $admin = User::factory()->admin()->create();
        Sanctum::actingAs($this->buyer);

        $this->putJson("/api/users/{$this->buyer->id}/block")->assertUnprocessable();
        $this->putJson("/api/users/{$admin->id}/block")->assertUnprocessable();
        $this->assertSame(0, UserBlock::count());
    }

    public function test_block_requires_login(): void
    {
        $this->putJson("/api/users/{$this->buyer->id}/block")->assertUnauthorized();
    }

    // ---------- อ่านแล้ว ----------

    public function test_messages_report_how_far_the_other_side_has_read(): void
    {
        $first = $this->say($this->buyer, 'ข้อความแรก')->json('id');
        $this->say($this->buyer, 'ข้อความสอง');

        Sanctum::actingAs($this->buyer);
        $this->getJson("/api/conversations/{$this->room->id}/messages")->assertJsonPath('other_read_id', 0);   // ผู้ขายยังไม่เปิดอ่าน

        Sanctum::actingAs($this->seller);
        $this->getJson("/api/conversations/{$this->room->id}/messages")->assertOk();                          // ผู้ขายเปิดห้อง = อ่านถึงล่าสุด

        Sanctum::actingAs($this->buyer);
        $read = $this->getJson("/api/conversations/{$this->room->id}/messages?after=0")->json('other_read_id');
        $this->assertGreaterThan($first, $read);
        $this->assertSame((int) Message::max('id'), $read);
    }
}
