<?php

namespace Tests\Feature;

use App\Enums\ProductStatus;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\Product;
use App\Models\Report;
use App\Models\Review;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ChatTest extends TestCase
{
    use RefreshDatabase;

    private User $seller;
    private User $buyer;
    private Product $product;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        Storage::fake('public');

        $this->seller = User::factory()->create(['name' => 'ผู้ขาย']);
        $this->buyer = User::factory()->create(['name' => 'ผู้ซื้อ']);
        $this->product = Product::factory()->for($this->seller, 'owner')->create(['title' => 'หนังสือ', 'price' => 150]);
    }

    /** PNG 1x1 จริง (เครื่องนี้ไม่มี GD จึงใช้ UploadedFile::fake()->image() ไม่ได้) */
    private function png(string $name = 'slip.png'): UploadedFile
    {
        $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==');

        return UploadedFile::fake()->createWithContent($name, $png);
    }

    private function room(): Conversation
    {
        return Conversation::create(['product_id' => $this->product->id, 'buyer_id' => $this->buyer->id]);
    }

    private function say(Conversation $room, User $from, string $body): Message
    {
        $m = Message::create(['conversation_id' => $room->id, 'sender_id' => $from->id, 'type' => 'text', 'body' => $body]);
        $room->update(['last_message_at' => now()]);

        return $m;
    }

    // ================= เริ่มแชท =================

    public function test_buyer_starts_a_chat_from_the_product_and_gets_the_same_room_again(): void
    {
        Sanctum::actingAs($this->buyer);

        $first = $this->postJson("/api/products/{$this->product->id}/conversations")
            ->assertCreated()
            ->assertJsonPath('data.role', 'buyer')
            ->assertJsonPath('data.product.title', 'หนังสือ')
            ->assertJsonPath('data.other.name', 'ผู้ขาย');

        $this->postJson("/api/products/{$this->product->id}/conversations")
            ->assertOk()
            ->assertJsonPath('data.id', $first->json('data.id'));
        $this->assertDatabaseCount('conversations', 1);
    }

    public function test_cannot_chat_with_yourself(): void
    {
        Sanctum::actingAs($this->seller);

        $this->postJson("/api/products/{$this->product->id}/conversations")->assertUnprocessable();
        $this->assertDatabaseCount('conversations', 0);
    }

    public function test_cannot_start_chat_on_closed_products_or_with_suspended_sellers_but_old_room_stays(): void
    {
        $old = $this->room();
        $this->product->update(['status' => ProductStatus::Closed]);
        Sanctum::actingAs($this->buyer);
        $this->postJson("/api/products/{$this->product->id}/conversations")->assertOk()->assertJsonPath('data.id', $old->id);

        Sanctum::actingAs(User::factory()->create());
        $this->postJson("/api/products/{$this->product->id}/conversations")->assertUnprocessable();

        $this->product->update(['status' => ProductStatus::Available]);
        $this->seller->forceFill(['suspended_at' => now()])->save();
        $this->postJson("/api/products/{$this->product->id}/conversations")->assertUnprocessable();
    }

    public function test_deleted_product_cannot_be_chatted_about(): void
    {
        $this->product->delete();
        Sanctum::actingAs($this->buyer);

        $this->postJson("/api/products/{$this->product->id}/conversations")->assertNotFound();
    }

    // ================= ห้องของฉัน =================

    public function test_inbox_lists_my_rooms_for_both_roles_sorted_by_latest_message(): void
    {
        $other = Product::factory()->create(['title' => 'ของคนอื่น']);
        $asBuyer = Conversation::create(['product_id' => $other->id, 'buyer_id' => $this->seller->id]); // ผู้ขายไปทักสินค้าคนอื่น
        $asSeller = $this->room();
        $this->say($asBuyer, $this->seller, 'เก่า');
        $this->travel(1)->minutes();
        $this->say($asSeller, $this->buyer, 'ใหม่กว่า');
        Conversation::create(['product_id' => Product::factory()->create()->id, 'buyer_id' => User::factory()->create()->id]); // ห้องของคนอื่น

        Sanctum::actingAs($this->seller);
        $res = $this->getJson('/api/conversations')->assertOk()->assertJsonCount(2, 'data');
        $res->assertJsonPath('data.0.id', $asSeller->id)->assertJsonPath('data.0.role', 'seller')
            ->assertJsonPath('data.1.id', $asBuyer->id)->assertJsonPath('data.1.role', 'buyer');
        $this->assertSame('ใหม่กว่า', $res->json('data.0.last_message.body'));
    }

    public function test_inbox_counts_unread_only_from_the_other_side(): void
    {
        $room = $this->room();
        $this->say($room, $this->buyer, 'a');
        $this->say($room, $this->buyer, 'b');
        $this->say($room, $this->seller, 'ของฉันเอง');

        Sanctum::actingAs($this->seller);
        $this->getJson('/api/conversations')->assertJsonPath('data.0.unread', 2);
        $this->getJson('/api/my/summary')->assertJsonPath('unread_messages', 2);

        Sanctum::actingAs($this->buyer);
        $this->getJson('/api/conversations')->assertJsonPath('data.0.unread', 1);
        $this->getJson('/api/my/summary')->assertJsonPath('unread_messages', 1);
    }

    public function test_opening_the_room_marks_it_read(): void
    {
        $room = $this->room();
        $this->say($room, $this->buyer, 'สวัสดี');
        Sanctum::actingAs($this->seller);

        $this->getJson("/api/conversations/{$room->id}/messages")->assertOk();

        $this->getJson('/api/conversations')->assertJsonPath('data.0.unread', 0);
        $this->getJson('/api/my/summary')->assertJsonPath('unread_messages', 0);

        // ข้อความใหม่หลังจากนั้นนับเป็นยังไม่อ่านอีกครั้ง
        $this->say($room, $this->buyer, 'ยังอยู่ไหม');
        $this->getJson('/api/my/summary')->assertJsonPath('unread_messages', 1);
    }

    public function test_strangers_cannot_open_rooms_or_read_messages(): void
    {
        $room = $this->room();
        $this->say($room, $this->buyer, 'ลับ');
        Sanctum::actingAs(User::factory()->create());

        $this->getJson("/api/conversations/{$room->id}")->assertForbidden();
        $this->getJson("/api/conversations/{$room->id}/messages")->assertForbidden();
        $this->postJson("/api/conversations/{$room->id}/messages", ['body' => 'แทรก'])->assertForbidden();
        $this->getJson('/api/conversations')->assertJsonCount(0, 'data');
        $this->assertDatabaseCount('messages', 1);
    }

    public function test_admin_cannot_read_a_room_through_normal_endpoints(): void
    {
        $room = $this->room();
        Sanctum::actingAs(User::factory()->admin()->create());

        $this->getJson("/api/conversations/{$room->id}/messages")->assertForbidden();
    }

    // ================= ข้อความ =================

    public function test_send_text_and_poll_for_new_messages(): void
    {
        $room = $this->room();
        Sanctum::actingAs($this->buyer);

        $sent = $this->postJson("/api/conversations/{$room->id}/messages", ['body' => '  ลดได้ไหม  '])
            ->assertCreated()
            ->assertJsonPath('type', 'text')
            ->assertJsonPath('body', 'ลดได้ไหม')
            ->assertJsonPath('mine', true);

        Sanctum::actingAs($this->seller);
        $this->postJson("/api/conversations/{$room->id}/messages", ['body' => 'ได้ครับ 130'])->assertCreated();

        $all = $this->getJson("/api/conversations/{$room->id}/messages")->assertOk();
        $this->assertSame(['ลดได้ไหม', 'ได้ครับ 130'], collect($all->json('data'))->pluck('body')->all());
        $this->assertSame([false, true], collect($all->json('data'))->pluck('mine')->all()); // มุมมองผู้ขาย

        $this->getJson("/api/conversations/{$room->id}/messages?after={$sent->json('id')}")
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.body', 'ได้ครับ 130');
        $last = $all->json('data.1.id');
        $this->getJson("/api/conversations/{$room->id}/messages?after={$last}")->assertJsonCount(0, 'data');
    }

    public function test_polling_also_returns_slips_confirmed_after_the_buyer_last_saw_them(): void
    {
        $room = $this->room();
        Sanctum::actingAs($this->buyer);
        $slip = $this->postJson("/api/conversations/{$room->id}/messages", ['image' => $this->png(), 'slip' => true])->json();

        // ผู้ซื้อดึงข้อความถึง id ของสลิป แล้วผู้ขายยืนยัน
        Sanctum::actingAs($this->seller);
        $this->postJson("/api/messages/{$slip['id']}/confirm")->assertOk();

        Sanctum::actingAs($this->buyer);
        $after = $slip['id'];
        $poll = $this->getJson("/api/conversations/{$room->id}/messages?after={$after}")->assertOk();

        $byId = collect($poll->json('data'))->keyBy('id');
        $this->assertNotNull($byId[$slip['id']]['confirmed_at']);        // สลิปเดิม สถานะเปลี่ยนเป็นยืนยันแล้ว
        $this->assertSame('system', $byId->last()['type']);              // และข้อความระบบที่เป็นของใหม่
        $this->assertCount(2, $byId);

        // สลิปที่ยังไม่ยืนยันไม่ถูกส่งซ้ำ
        $this->getJson("/api/conversations/{$room->id}/messages?after=" . $byId->last()['id'])
            ->assertJsonCount(1, 'data'); // มีเฉพาะสลิปที่ยืนยันแล้ว (ไว้ทับสถานะ)
    }

    public function test_history_is_paged_with_before(): void
    {
        $room = $this->room();
        for ($i = 1; $i <= 60; $i++) {
            $this->say($room, $this->buyer, "ข้อความ $i");
        }
        Sanctum::actingAs($this->seller);

        $page = $this->getJson("/api/conversations/{$room->id}/messages")
            ->assertJsonCount(50, 'data')->assertJsonPath('has_more', true);
        $this->assertSame('ข้อความ 11', $page->json('data.0.body'));
        $this->assertSame('ข้อความ 60', $page->json('data.49.body'));

        $older = $this->getJson("/api/conversations/{$room->id}/messages?before={$page->json('data.0.id')}")
            ->assertJsonCount(10, 'data')->assertJsonPath('has_more', false);
        $this->assertSame('ข้อความ 1', $older->json('data.0.body'));
    }

    public function test_message_validation_in_thai(): void
    {
        $room = $this->room();
        Sanctum::actingAs($this->buyer);
        $url = "/api/conversations/{$room->id}/messages";

        $this->postJson($url, [])->assertJsonPath('errors.body.0', 'กรุณาพิมพ์ข้อความหรือแนบรูป');
        $this->postJson($url, ['body' => '   '])->assertJsonValidationErrors('body');
        $this->postJson($url, ['body' => str_repeat('ก', 1001)])->assertJsonValidationErrors('body');
        $this->postJson($url, ['image' => UploadedFile::fake()->create('virus.php', 5, 'application/x-php')])
            ->assertJsonValidationErrors('image');
        $this->assertDatabaseCount('messages', 0);
    }

    public function test_images_are_private_and_only_participants_can_open_them(): void
    {
        $room = $this->room();
        Sanctum::actingAs($this->buyer);
        $res = $this->postJson("/api/conversations/{$room->id}/messages", ['image' => $this->png('photo.png'), 'body' => 'สภาพจริง'])
            ->assertCreated()
            ->assertJsonPath('type', 'image')
            ->assertJsonPath('body', 'สภาพจริง');

        $message = Message::first();
        Storage::disk('local')->assertExists($message->file_path);
        Storage::disk('public')->assertDirectoryEmpty('/'); // ไม่ได้อยู่ในที่เปิดสาธารณะ
        $this->assertStringStartsNotWith('http', $res->json('file_url'));

        $url = '/api/' . $res->json('file_url');
        $this->getJson($url)->assertOk();
        Sanctum::actingAs($this->seller);
        $this->getJson($url)->assertOk();

        Sanctum::actingAs(User::factory()->create());
        $this->getJson($url)->assertForbidden();
    }

    public function test_files_require_login(): void
    {
        $room = $this->room();
        $m = Message::create(['conversation_id' => $room->id, 'sender_id' => $this->buyer->id, 'type' => 'image', 'file_path' => 'chat/x.png']);

        $this->getJson("/api/messages/{$m->id}/file")->assertUnauthorized();
    }

    public function test_cannot_message_a_suspended_counterpart(): void
    {
        $room = $this->room();
        $this->seller->forceFill(['suspended_at' => now()])->save();
        Sanctum::actingAs($this->buyer);

        $this->postJson("/api/conversations/{$room->id}/messages", ['body' => 'hi'])->assertUnprocessable();
    }

    // ================= สลิป =================

    public function test_buyer_attaches_a_slip_and_seller_confirms_payment(): void
    {
        $room = $this->room();
        Sanctum::actingAs($this->buyer);
        $slip = $this->postJson("/api/conversations/{$room->id}/messages", ['image' => $this->png(), 'slip' => true, 'body' => 'โอน 130 แล้วครับ'])
            ->assertCreated()
            ->assertJsonPath('type', 'slip')
            ->assertJsonPath('can_confirm', false)       // ผู้ซื้อกดยืนยันเองไม่ได้
            ->assertJsonPath('confirmed_at', null);

        $this->postJson("/api/messages/{$slip->json('id')}/confirm")->assertForbidden();

        Sanctum::actingAs($this->seller);
        $list = $this->getJson("/api/conversations/{$room->id}/messages");
        $this->assertTrue($list->json('data.0.can_confirm'));

        $this->postJson("/api/messages/{$slip->json('id')}/confirm")
            ->assertOk()
            ->assertJsonPath('can_confirm', false);
        $this->assertNotNull(Message::find($slip->json('id'))->confirmed_at);

        $system = Message::where('type', 'system')->first();
        $this->assertStringContainsString('ได้รับเงินแล้ว', $system->body);
        $this->assertSame($this->seller->id, $system->sender_id);

        $this->postJson("/api/messages/{$slip->json('id')}/confirm")
            ->assertUnprocessable()
            ->assertJsonPath('message', 'สลิปนี้ยืนยันไปแล้ว');
    }

    public function test_only_the_buyer_can_send_slips_and_a_slip_needs_an_image(): void
    {
        $room = $this->room();

        Sanctum::actingAs($this->seller);
        $this->postJson("/api/conversations/{$room->id}/messages", ['image' => $this->png(), 'slip' => true])->assertForbidden();

        Sanctum::actingAs($this->buyer);
        $this->postJson("/api/conversations/{$room->id}/messages", ['body' => 'โอนแล้ว', 'slip' => true])
            ->assertJsonValidationErrors('image');
        $this->assertDatabaseCount('messages', 0);
    }

    public function test_only_slips_can_be_confirmed(): void
    {
        $room = $this->room();
        $text = $this->say($room, $this->buyer, 'โอนแล้ว');
        Sanctum::actingAs($this->seller);

        $this->postJson("/api/messages/{$text->id}/confirm")->assertUnprocessable();
    }

    // ================= ขายให้คนนี้ + รีวิวการขาย =================

    public function test_seller_marks_the_sale_to_this_buyer(): void
    {
        $room = $this->room();
        Sanctum::actingAs($this->seller);

        $this->postJson("/api/conversations/{$room->id}/sell")
            ->assertOk()
            ->assertJsonPath('data.product.status', 'closed')
            ->assertJsonPath('data.sale', 'to_buyer')
            ->assertJsonPath('data.can_sell', false);

        $product = $this->product->fresh();
        $this->assertSame(ProductStatus::Closed, $product->status);
        $this->assertSame($this->buyer->id, $product->buyer_id);
        $this->assertDatabaseHas('messages', ['conversation_id' => $room->id, 'type' => 'system']);

        $this->postJson("/api/conversations/{$room->id}/sell")->assertUnprocessable(); // ขายไปแล้ว
    }

    public function test_only_the_seller_can_sell_and_only_sale_products(): void
    {
        $room = $this->room();
        Sanctum::actingAs($this->buyer);
        $this->postJson("/api/conversations/{$room->id}/sell")->assertForbidden();

        $rent = Product::factory()->forRent()->for($this->seller, 'owner')->create();
        $rentRoom = Conversation::create(['product_id' => $rent->id, 'buyer_id' => $this->buyer->id]);
        Sanctum::actingAs($this->seller);
        $this->postJson("/api/conversations/{$rentRoom->id}/sell")->assertUnprocessable();
        $this->assertNull($rent->fresh()->buyer_id);
    }

    public function test_other_rooms_see_that_the_item_went_to_someone_else(): void
    {
        $room = $this->room();
        $otherBuyer = User::factory()->create();
        $otherRoom = Conversation::create(['product_id' => $this->product->id, 'buyer_id' => $otherBuyer->id]);
        Sanctum::actingAs($this->seller);
        $this->postJson("/api/conversations/{$room->id}/sell")->assertOk();

        $this->getJson("/api/conversations/{$otherRoom->id}")
            ->assertJsonPath('data.sale', 'to_other')->assertJsonPath('data.can_sell', false);
    }

    public function test_sale_review_flow(): void
    {
        $room = $this->room();
        Sanctum::actingAs($this->seller);

        $this->postJson("/api/products/{$this->product->id}/review", ['rating' => 5])
            ->assertUnprocessable()
            ->assertJsonPath('message', 'รีวิวการขายได้หลังผู้ขายยืนยันขายให้ผู้ซื้อแล้วเท่านั้น');

        $this->postJson("/api/conversations/{$room->id}/sell")->assertOk();
        $this->postJson("/api/products/{$this->product->id}/review", ['rating' => 4, 'comment' => 'จ่ายตรงเวลา'])->assertCreated();
        $this->postJson("/api/products/{$this->product->id}/review", ['rating' => 1])->assertUnprocessable(); // ซ้ำ

        Sanctum::actingAs($this->buyer);
        $this->postJson("/api/products/{$this->product->id}/review", ['rating' => 5])->assertCreated();

        $this->assertDatabaseHas('reviews', ['product_id' => $this->product->id, 'reviewer_id' => $this->seller->id, 'reviewee_id' => $this->buyer->id, 'rating' => 4]);
        $this->assertDatabaseHas('reviews', ['product_id' => $this->product->id, 'reviewer_id' => $this->buyer->id, 'reviewee_id' => $this->seller->id, 'rating' => 5]);
        $this->assertNull(Review::first()->rental_id);

        Sanctum::actingAs(User::factory()->create()); // คนนอกรีวิวไม่ได้
        $this->postJson("/api/products/{$this->product->id}/review", ['rating' => 1])->assertForbidden();
    }

    public function test_sale_review_validation_and_unrelated_buyers(): void
    {
        $room = $this->room();
        Sanctum::actingAs($this->seller);
        $this->postJson("/api/conversations/{$room->id}/sell");

        $this->postJson("/api/products/{$this->product->id}/review", [])->assertJsonPath('errors.rating.0', 'กรุณาเลือกคะแนน');

        Sanctum::actingAs($this->buyer);
        $this->postJson("/api/products/{$this->product->id}/review", ['rating' => 9])->assertJsonValidationErrors('rating');
        $this->assertDatabaseCount('reviews', 0);
    }

    public function test_product_detail_exposes_the_deal_only_to_the_two_parties(): void
    {
        $room = $this->room();
        Sanctum::actingAs($this->seller);
        $this->postJson("/api/conversations/{$room->id}/sell");

        $this->getJson("/api/products/{$this->product->id}")
            ->assertJsonPath('data.deal.counterpart.name', 'ผู้ซื้อ')
            ->assertJsonPath('data.deal.my_role', 'seller')
            ->assertJsonPath('data.deal.can_review', true);

        Sanctum::actingAs($this->buyer);
        $this->getJson("/api/products/{$this->product->id}")
            ->assertJsonPath('data.deal.counterpart.name', 'ผู้ขาย')
            ->assertJsonPath('data.deal.my_role', 'buyer');
        $this->postJson("/api/products/{$this->product->id}/review", ['rating' => 5]);
        $this->getJson("/api/products/{$this->product->id}")
            ->assertJsonPath('data.deal.can_review', false)->assertJsonPath('data.deal.my_review.rating', 5);

        Sanctum::actingAs(User::factory()->create());
        $this->getJson("/api/products/{$this->product->id}")->assertJsonPath('data.deal', null);
    }

    public function test_sale_reviews_show_in_the_public_profile_with_context(): void
    {
        $room = $this->room();
        Sanctum::actingAs($this->seller);
        $this->postJson("/api/conversations/{$room->id}/sell");
        Sanctum::actingAs($this->buyer);
        $this->postJson("/api/products/{$this->product->id}/review", ['rating' => 5, 'comment' => 'ของดี']);

        $this->getJson("/api/users/{$this->seller->id}")->assertJsonPath('rating_avg', 5)->assertJsonPath('rating_count', 1);
        $this->getJson("/api/users/{$this->seller->id}/reviews")
            ->assertJsonPath('data.0.reviewer_role', 'buyer')
            ->assertJsonPath('data.0.product.title', 'หนังสือ')
            ->assertJsonPath('data.0.comment', 'ของดี');
    }

    public function test_reopening_a_sold_item_clears_the_recorded_buyer(): void
    {
        $room = $this->room();
        Sanctum::actingAs($this->seller);
        $this->postJson("/api/conversations/{$room->id}/sell");
        $this->assertNotNull($this->product->fresh()->buyer_id);

        $this->patchJson("/api/products/{$this->product->id}", ['status' => 'available'])->assertOk();

        $this->assertNull($this->product->fresh()->buyer_id);
    }

    // ================= รายงานการสนทนา + แอดมิน =================

    public function test_participant_reports_a_conversation_and_admin_can_then_read_it(): void
    {
        $room = $this->room();
        $this->say($room, $this->seller, 'โอนมาก่อนนะ');
        $admin = User::factory()->admin()->create();

        Sanctum::actingAs($admin);
        $this->getJson("/api/admin/conversations/{$room->id}")->assertForbidden(); // ยังไม่มีรายงาน = อ่านไม่ได้

        Sanctum::actingAs($this->buyer);
        $this->postJson('/api/reports', ['target_type' => 'conversation', 'target_id' => $room->id, 'reason' => 'fraud', 'details' => 'ให้โอนก่อน'])
            ->assertCreated();

        Sanctum::actingAs($admin);
        $this->getJson("/api/admin/conversations/{$room->id}")
            ->assertOk()
            ->assertJsonPath('conversation.product.title', 'หนังสือ')
            ->assertJsonCount(1, 'messages')
            ->assertJsonPath('messages.0.body', 'โอนมาก่อนนะ');
    }

    public function test_admin_can_open_chat_files_only_for_reported_rooms(): void
    {
        $room = $this->room();
        Sanctum::actingAs($this->buyer);
        $slip = $this->postJson("/api/conversations/{$room->id}/messages", ['image' => $this->png(), 'slip' => true])->json('file_url');
        $slip = '/api/' . $slip;
        $admin = User::factory()->admin()->create();

        Sanctum::actingAs($admin);
        $this->getJson($slip)->assertForbidden();

        Report::create(['reporter_id' => $this->buyer->id, 'target_type' => 'conversation', 'target_id' => $room->id, 'reason' => 'spam']);
        $this->getJson($slip)->assertOk();
    }

    public function test_only_participants_can_report_a_conversation_and_students_cannot_use_the_admin_view(): void
    {
        $room = $this->room();
        Sanctum::actingAs(User::factory()->create());

        $this->postJson('/api/reports', ['target_type' => 'conversation', 'target_id' => $room->id, 'reason' => 'spam'])
            ->assertJsonPath('errors.target_id.0', 'ไม่พบห้องแชทนี้');
        $this->getJson("/api/admin/conversations/{$room->id}")->assertForbidden();

        Sanctum::actingAs($this->seller); // ผู้ขายรายงานห้องที่ตัวเองอยู่ได้ และรายงานซ้ำเรื่องเดิมไม่ได้
        $payload = ['target_type' => 'conversation', 'target_id' => $room->id, 'reason' => 'spam'];
        $this->postJson('/api/reports', $payload)->assertCreated();
        $this->postJson('/api/reports', $payload)->assertUnprocessable();
    }

    public function test_admin_report_list_shows_conversation_targets_with_participants(): void
    {
        $room = $this->room();
        Report::create(['reporter_id' => $this->buyer->id, 'target_type' => 'conversation', 'target_id' => $room->id, 'reason' => 'fraud']);
        Sanctum::actingAs(User::factory()->admin()->create());

        $target = $this->getJson('/api/admin/reports')->assertOk()->json('data.0.target');
        $this->assertSame('conversation', $target['type']);
        $this->assertSame('แชทเรื่อง "หนังสือ"', $target['label']);
        $this->assertEqualsCanonicalizing(['buyer', 'seller'], collect($target['participants'])->pluck('role')->all());
    }

    public function test_chat_routes_require_login(): void
    {
        $room = $this->room();

        $this->getJson('/api/conversations')->assertUnauthorized();
        $this->getJson("/api/conversations/{$room->id}/messages")->assertUnauthorized();
        $this->postJson("/api/products/{$this->product->id}/conversations")->assertUnauthorized();
        $this->postJson("/api/conversations/{$room->id}/sell")->assertUnauthorized();
        $this->postJson("/api/products/{$this->product->id}/review", [])->assertUnauthorized();
    }
}
