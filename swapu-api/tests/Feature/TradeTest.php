<?php

namespace Tests\Feature;

use App\Enums\ProductStatus;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\Product;
use App\Models\User;
use App\Models\UserBlock;
use App\Models\UserNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

// ขอซื้อผ่านแชท + ประวัติการซื้อขาย (/my/purchases, /my/sales)
class TradeTest extends TestCase
{
    use RefreshDatabase;

    private User $seller;
    private User $buyer;
    private Product $product;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seller = User::factory()->create();
        $this->buyer = User::factory()->create();
        $this->product = Product::factory()->for($this->seller, 'owner')->create(['price' => 250]);
    }

    private function requestPurchase(?User $as = null)
    {
        Sanctum::actingAs($as ?? $this->buyer);

        return $this->postJson("/api/products/{$this->product->id}/purchase-request");
    }

    public function test_purchase_request_opens_chat_posts_message_and_notifies_seller(): void
    {
        $id = $this->requestPurchase()->assertOk()->assertJsonPath('data.purchase_requested', true)->json('data.id');

        $room = Conversation::findOrFail($id);
        $this->assertNotNull($room->purchase_requested_at);
        $this->assertStringContainsString('฿250', Message::where('conversation_id', $id)->sole()->body);
        $this->assertSame("/chats/{$id}", UserNotification::where('user_id', $this->seller->id)->sole()->url);
        // ประกาศยังแสดงในตลาด
        $this->assertSame(ProductStatus::Available, $this->product->fresh()->status);
    }

    public function test_requesting_twice_does_not_repeat_the_message(): void
    {
        $this->requestPurchase()->assertOk();
        $this->requestPurchase()->assertOk();

        $this->assertDatabaseCount('messages', 1);
        $this->assertDatabaseCount('user_notifications', 1);
    }

    public function test_cannot_request_own_rent_closed_or_blocked_products(): void
    {
        $this->requestPurchase($this->seller)->assertUnprocessable();

        $rent = Product::factory()->forRent()->for($this->seller, 'owner')->create();
        Sanctum::actingAs($this->buyer);
        $this->postJson("/api/products/{$rent->id}/purchase-request")->assertUnprocessable();

        UserBlock::create(['blocker_id' => $this->seller->id, 'blocked_id' => $this->buyer->id]);
        $this->requestPurchase()->assertUnprocessable();
        UserBlock::query()->delete();

        $this->product->update(['status' => ProductStatus::Closed]);
        $this->requestPurchase()->assertUnprocessable();
    }

    public function test_buyer_cancels_and_seller_declines(): void
    {
        $id = $this->requestPurchase()->json('data.id');
        $this->postJson("/api/conversations/{$id}/purchase-request/cancel")->assertOk()->assertJsonPath('data.purchase_requested', false);
        $this->postJson("/api/conversations/{$id}/purchase-request/cancel")->assertUnprocessable();

        $this->requestPurchase();
        Sanctum::actingAs($this->seller);
        $this->postJson("/api/conversations/{$id}/purchase-request/cancel")->assertOk();
        $this->assertStringContainsString('ผู้ขายปฏิเสธ', Message::latest('id')->first()->body);
    }

    public function test_selling_sets_sold_at_and_clears_other_requests(): void
    {
        $mine = $this->requestPurchase()->json('data.id');
        $other = User::factory()->create();
        $theirs = $this->requestPurchase($other)->json('data.id');

        Sanctum::actingAs($this->seller);
        $this->postJson("/api/conversations/{$mine}/sell")->assertOk();

        $this->assertNotNull($this->product->fresh()->sold_at);
        $this->assertNull(Conversation::find($mine)->purchase_requested_at);
        $this->assertNull(Conversation::find($theirs)->purchase_requested_at);
        $this->assertStringContainsString('ขายให้ผู้ซื้อคนอื่นแล้ว', Message::where('conversation_id', $theirs)->latest('id')->first()->body);
    }

    public function test_purchase_and_sales_history(): void
    {
        $room = $this->requestPurchase()->json('data.id');
        Sanctum::actingAs($this->seller);
        $this->postJson("/api/conversations/{$room}/sell")->assertOk();
        // ปิดการขายเองโดยไม่ระบุผู้ซื้อ
        $offline = Product::factory()->for($this->seller, 'owner')->create(['price' => 100]);
        $this->patchJson("/api/products/{$offline->id}", ['status' => 'closed'])->assertOk();

        $this->getJson('/api/my/sales')->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('summary.count', 2)
            ->assertJsonPath('summary.total', 350)
            ->assertJsonPath('data.0.counterpart', null)
            ->assertJsonPath('data.0.can_review', false)
            ->assertJsonPath('data.1.counterpart.id', $this->buyer->id)
            ->assertJsonPath('data.1.conversation_id', $room)
            ->assertJsonPath('data.1.can_review', true);

        Sanctum::actingAs($this->buyer);
        $this->getJson('/api/my/purchases')->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.counterpart.id', $this->seller->id)
            ->assertJsonPath('data.0.price', 250);

        $this->postJson("/api/products/{$this->product->id}/review", ['rating' => 4])->assertCreated();
        $this->getJson('/api/my/purchases')->assertJsonPath('data.0.can_review', false)
            ->assertJsonPath('data.0.my_review.rating', 4);
    }

    public function test_reopening_a_sold_product_clears_buyer_and_sold_at(): void
    {
        $room = $this->requestPurchase()->json('data.id');
        Sanctum::actingAs($this->seller);
        $this->postJson("/api/conversations/{$room}/sell")->assertOk();

        $this->patchJson("/api/products/{$this->product->id}", ['status' => 'available'])->assertOk();

        $fresh = $this->product->fresh();
        $this->assertNull($fresh->buyer_id);
        $this->assertNull($fresh->sold_at);
        $this->getJson('/api/my/sales')->assertJsonCount(0, 'data');
    }

    public function test_buyers_list_is_owner_only_and_requesters_first(): void
    {
        $chatOnly = User::factory()->create();
        Sanctum::actingAs($chatOnly);
        $this->postJson("/api/products/{$this->product->id}/conversations")->assertCreated();
        $this->requestPurchase()->assertOk();

        $this->getJson("/api/products/{$this->product->id}/buyers")->assertForbidden();

        Sanctum::actingAs($this->seller);
        $this->getJson("/api/products/{$this->product->id}/buyers")->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.id', $this->buyer->id)
            ->assertJsonPath('data.0.requested', true)
            ->assertJsonPath('data.1.requested', false);
    }
}
