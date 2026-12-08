<?php

namespace Tests\Feature;

use App\Models\CreditOrder;
use App\Models\CreditPackage;
use App\Models\CreditTier;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CreditOrdersTest extends TestCase
{
    use RefreshDatabase;

    private User $buyer;
    private User $admin;
    private CreditPackage $package;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        config(['swapu.promptpay_id' => '0812345678', 'swapu.promptpay_name' => 'ร้านทดสอบ']);

        $this->buyer = User::factory()->create();
        $this->admin = User::factory()->admin()->create();
        $this->package = CreditPackage::where('credits', 30)->first();   // แพ็กกลาง ฿50 (ค่าเริ่มต้นจาก migration)
    }

    private function png(): UploadedFile
    {
        $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==');

        return UploadedFile::fake()->createWithContent('slip.png', $png);
    }

    private function order(?User $user = null): CreditOrder
    {
        Sanctum::actingAs($user ?? $this->buyer);
        $id = $this->postJson('/api/credit-orders', ['package_id' => $this->package->id])->assertCreated()->json('data.id');

        return CreditOrder::find($id);
    }

    // ================= สั่งซื้อ =================

    public function test_ordering_a_package_returns_a_promptpay_qr_with_the_amount(): void
    {
        Sanctum::actingAs($this->buyer);

        $res = $this->postJson('/api/credit-orders', ['package_id' => $this->package->id])
            ->assertCreated()
            ->assertJsonPath('data.status', 'pending')
            ->assertJsonPath('data.credits', 30)
            ->assertJsonPath('data.amount', 50)
            ->assertJsonPath('data.has_slip', false)
            ->assertJsonPath('data.payment.configured', true)
            ->assertJsonPath('data.payment.account_name', 'ร้านทดสอบ')
            ->assertJsonPath('data.payment.amount', 50);

        $this->assertMatchesRegularExpression('/^SW\d{6}$/', $res->json('data.reference'));
        $this->assertStringContainsString('54' . '05' . '50.00', $res->json('data.payment.payload'));
        $this->assertStringContainsString('0066812345678', $res->json('data.payment.payload'));
        $this->assertSame(30, $this->buyer->fresh()->credits);               // ยังไม่ได้เครดิตจนกว่าแอดมินอนุมัติ
    }

    public function test_without_a_configured_promptpay_the_order_says_so(): void
    {
        config(['swapu.promptpay_id' => null]);
        Sanctum::actingAs($this->buyer);

        $this->postJson('/api/credit-orders', ['package_id' => $this->package->id])
            ->assertCreated()
            ->assertJsonPath('data.payment.configured', false)
            ->assertJsonPath('data.payment.payload', null);

        config(['swapu.promptpay_id' => 'not-a-number']);
        $this->postJson('/api/credit-orders', ['package_id' => $this->package->id])
            ->assertJsonPath('data.payment.configured', false);
    }

    public function test_the_order_keeps_a_snapshot_when_the_package_changes_later(): void
    {
        $order = $this->order();

        $this->package->update(['credits' => 999, 'price' => 1, 'name' => 'เปลี่ยนแล้ว']);

        $order->refresh();
        $this->assertSame([30, 50, 'แพ็กกลาง'], [$order->credits, $order->amount, $order->package_name]);
    }

    public function test_package_validation_and_inactive_packages(): void
    {
        Sanctum::actingAs($this->buyer);

        $this->postJson('/api/credit-orders', [])->assertJsonPath('errors.package_id.0', 'กรุณาเลือกแพ็กเกจ');
        $this->postJson('/api/credit-orders', ['package_id' => 9999])->assertJsonPath('errors.package_id.0', 'ไม่พบแพ็กเกจนี้');

        $this->package->update(['is_active' => false]);
        $this->postJson('/api/credit-orders', ['package_id' => $this->package->id])->assertUnprocessable();
        $this->assertDatabaseCount('credit_orders', 0);
    }

    public function test_at_most_three_open_orders_per_user(): void
    {
        Sanctum::actingAs($this->buyer);
        for ($i = 0; $i < 3; $i++) {
            $this->postJson('/api/credit-orders', ['package_id' => $this->package->id])->assertCreated();
        }

        $this->postJson('/api/credit-orders', ['package_id' => $this->package->id])->assertUnprocessable();

        CreditOrder::first()->update(['status' => 'cancelled']);                // ปิดออเดอร์หนึ่ง ก็สั่งใหม่ได้
        $this->postJson('/api/credit-orders', ['package_id' => $this->package->id])->assertCreated();
    }

    public function test_orders_are_private_to_their_owner(): void
    {
        $order = $this->order();

        Sanctum::actingAs(User::factory()->create());
        $this->getJson("/api/credit-orders/{$order->id}")->assertForbidden();
        $this->getJson('/api/credit-orders')->assertJsonCount(0, 'data');
        $this->postJson("/api/credit-orders/{$order->id}/cancel")->assertForbidden();
        $this->postJson("/api/credit-orders/{$order->id}/slip", ['slip' => $this->png()])->assertForbidden();

        Sanctum::actingAs($this->buyer);
        $this->getJson('/api/credit-orders')->assertJsonCount(1, 'data');
    }

    public function test_admins_do_not_see_the_payment_block_of_other_peoples_orders(): void
    {
        $order = $this->order();

        Sanctum::actingAs($this->admin);
        $this->getJson("/api/credit-orders/{$order->id}")->assertOk()->assertJsonPath('data.payment', null);
    }

    // ================= สลิป =================

    public function test_slip_is_stored_privately_and_viewable_by_owner_and_admin_only(): void
    {
        $order = $this->order();

        $this->postJson("/api/credit-orders/{$order->id}/slip", ['slip' => $this->png()])
            ->assertOk()->assertJsonPath('data.has_slip', true);

        $path = $order->fresh()->slip_path;
        Storage::disk('local')->assertExists($path);
        Storage::disk('public')->assertMissing($path);

        $this->getJson("/api/credit-orders/{$order->id}/slip")->assertOk();
        Sanctum::actingAs($this->admin);
        $this->getJson("/api/credit-orders/{$order->id}/slip")->assertOk();

        Sanctum::actingAs(User::factory()->create());
        $this->getJson("/api/credit-orders/{$order->id}/slip")->assertForbidden();
    }

    public function test_replacing_a_slip_deletes_the_old_file(): void
    {
        $order = $this->order();
        $this->postJson("/api/credit-orders/{$order->id}/slip", ['slip' => $this->png()]);
        $old = $order->fresh()->slip_path;

        $this->postJson("/api/credit-orders/{$order->id}/slip", ['slip' => $this->png()])->assertOk();

        Storage::disk('local')->assertMissing($old);
        Storage::disk('local')->assertExists($order->fresh()->slip_path);
    }

    public function test_slip_validation_and_closed_orders(): void
    {
        $order = $this->order();

        $this->postJson("/api/credit-orders/{$order->id}/slip", [])->assertJsonPath('errors.slip.0', 'กรุณาแนบรูปสลิป');
        $this->postJson("/api/credit-orders/{$order->id}/slip", ['slip' => UploadedFile::fake()->create('x.php', 5, 'application/x-php')])
            ->assertJsonValidationErrors('slip');

        $order->update(['status' => 'rejected']);
        $this->postJson("/api/credit-orders/{$order->id}/slip", ['slip' => $this->png()])->assertUnprocessable();
    }

    public function test_cancel_only_while_pending(): void
    {
        $order = $this->order();

        $this->postJson("/api/credit-orders/{$order->id}/cancel")->assertOk()->assertJsonPath('data.status', 'cancelled');
        $this->postJson("/api/credit-orders/{$order->id}/cancel")->assertUnprocessable();
    }

    // ================= แอดมินอนุมัติ / ปฏิเสธ =================

    public function test_admin_approval_grants_the_credits_exactly_once(): void
    {
        $order = $this->order();
        Sanctum::actingAs($this->admin);

        $this->postJson("/api/admin/credit-orders/{$order->id}/approve", ['note' => 'ตรวจแล้ว'])
            ->assertOk()->assertJsonPath('data.status', 'approved');

        $this->assertSame(60, $this->buyer->fresh()->credits);                 // 30 ต้อนรับ + 30 ที่ซื้อ
        $this->assertDatabaseHas('credit_transactions', [
            'user_id' => $this->buyer->id, 'amount' => 30, 'balance_after' => 60, 'type' => 'purchase',
            'order_id' => $order->id, 'created_by' => $this->admin->id,
        ]);
        $this->assertSame($this->admin->id, $order->fresh()->reviewed_by);

        $this->postJson("/api/admin/credit-orders/{$order->id}/approve")->assertUnprocessable(); // กดซ้ำ
        $this->assertSame(60, $this->buyer->fresh()->credits);
    }

    public function test_rejection_needs_a_reason_and_grants_nothing(): void
    {
        $order = $this->order();
        Sanctum::actingAs($this->admin);

        $this->postJson("/api/admin/credit-orders/{$order->id}/reject")->assertJsonValidationErrors('note');
        $this->postJson("/api/admin/credit-orders/{$order->id}/reject", ['note' => 'ยอดไม่ตรง'])
            ->assertOk()->assertJsonPath('data.status', 'rejected')->assertJsonPath('data.admin_note', 'ยอดไม่ตรง');

        $this->assertSame(30, $this->buyer->fresh()->credits);

        Sanctum::actingAs($this->buyer);                                       // ผู้ซื้อเห็นเหตุผลที่ถูกปฏิเสธ
        $this->getJson("/api/credit-orders/{$order->id}")->assertJsonPath('data.admin_note', 'ยอดไม่ตรง');
    }

    public function test_cancelled_or_handled_orders_cannot_be_approved(): void
    {
        $order = $this->order();
        $this->postJson("/api/credit-orders/{$order->id}/cancel");
        Sanctum::actingAs($this->admin);

        $this->postJson("/api/admin/credit-orders/{$order->id}/approve")->assertUnprocessable();
        $this->assertSame(30, $this->buyer->fresh()->credits);
    }

    public function test_admin_order_list_filters_and_shows_the_buyer(): void
    {
        $a = $this->order();
        $b = $this->order(User::factory()->create(['name' => 'คนซื้อ2']));
        $b->update(['status' => 'approved']);
        Sanctum::actingAs($this->admin);

        $this->getJson('/api/admin/credit-orders')->assertOk()->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $a->id)->assertJsonPath('data.0.user.email', $this->buyer->email);
        $this->getJson('/api/admin/credit-orders?status=approved')->assertJsonPath('data.0.user.name', 'คนซื้อ2');
        $this->getJson('/api/admin/credit-orders?status=all')->assertJsonCount(2, 'data');
        $this->getJson('/api/admin/credit-orders?status=hack')->assertUnprocessable();
    }

    public function test_students_cannot_use_any_admin_credit_route(): void
    {
        $order = $this->order();

        $this->getJson('/api/admin/credit-orders')->assertForbidden();
        $this->postJson("/api/admin/credit-orders/{$order->id}/approve")->assertForbidden();
        $this->postJson("/api/admin/credit-orders/{$order->id}/reject", ['note' => 'x'])->assertForbidden();
        $this->getJson('/api/admin/packages')->assertForbidden();
        $this->postJson('/api/admin/packages', ['name' => 'x', 'credits' => 1, 'price' => 1])->assertForbidden();
        $this->getJson('/api/admin/tiers')->assertForbidden();
        $this->putJson('/api/admin/tiers', ['tiers' => [['min_value' => 0, 'credits' => 1]]])->assertForbidden();
        $this->postJson("/api/admin/users/{$this->buyer->id}/credits", ['amount' => 999, 'note' => 'x'])->assertForbidden();

        $this->assertSame(30, $this->buyer->fresh()->credits);
        $this->assertSame('pending', $order->fresh()->status);
    }

    // ================= แพ็กเกจและอัตรา =================

    public function test_package_crud(): void
    {
        Sanctum::actingAs($this->admin);

        $id = $this->postJson('/api/admin/packages', ['name' => 'โปร', 'credits' => 500, 'price' => 399, 'sort' => 9])
            ->assertCreated()->assertJsonPath('name', 'โปร')->json('id');
        $this->putJson("/api/admin/packages/{$id}", ['name' => 'โปรใหม่', 'credits' => 600, 'price' => 349, 'is_active' => false])
            ->assertOk()->assertJsonPath('credits', 600)->assertJsonPath('is_active', false);
        $this->getJson('/api/admin/packages')->assertJsonCount(4);

        $this->deleteJson("/api/admin/packages/{$id}")->assertOk();
        $this->assertDatabaseMissing('credit_packages', ['id' => $id]);
    }

    public function test_package_validation_in_thai(): void
    {
        Sanctum::actingAs($this->admin);

        $this->postJson('/api/admin/packages', [])->assertJsonPath('errors.name.0', 'กรุณาระบุชื่อแพ็กเกจ')
            ->assertJsonPath('errors.credits.0', 'กรุณาระบุจำนวนเครดิต')->assertJsonPath('errors.price.0', 'กรุณาระบุราคา (บาท)');
        $this->postJson('/api/admin/packages', ['name' => 'x', 'credits' => 0, 'price' => 0])->assertJsonValidationErrors(['credits', 'price']);
        $this->postJson('/api/admin/packages', ['name' => 'x', 'credits' => 5, 'price' => 9.5])->assertJsonValidationErrors('price');
    }

    public function test_deleting_a_package_keeps_old_orders_intact(): void
    {
        $order = $this->order();
        Sanctum::actingAs($this->admin);

        $this->deleteJson("/api/admin/packages/{$this->package->id}")->assertOk();

        $this->assertSame('แพ็กกลาง', $order->fresh()->package_name);
        $this->assertNull($order->fresh()->package_id);
        $this->postJson("/api/admin/credit-orders/{$order->id}/approve")->assertOk();      // ยังอนุมัติได้
    }

    public function test_tiers_can_be_replaced_and_new_rates_apply_immediately(): void
    {
        Sanctum::actingAs($this->admin);

        $this->putJson('/api/admin/tiers', ['tiers' => [['min_value' => 0, 'credits' => 2], ['min_value' => 1000, 'credits' => 5]]])
            ->assertOk()->assertJsonCount(2);

        Sanctum::actingAs($this->buyer);
        $this->getJson('/api/pricing/quote?type=sale&price=300')->assertJsonPath('credits', 2);
        $this->getJson('/api/pricing/quote?type=sale&price=1500')->assertJsonPath('credits', 5);
    }

    public function test_tier_validation_rules(): void
    {
        Sanctum::actingAs($this->admin);
        $before = CreditTier::count();

        $this->putJson('/api/admin/tiers', ['tiers' => [['min_value' => 100, 'credits' => 1]]])
            ->assertJsonValidationErrors('tiers');                                           // ต้องมีแถวเริ่มที่ 0
        $this->putJson('/api/admin/tiers', ['tiers' => [['min_value' => 0, 'credits' => 1], ['min_value' => 0, 'credits' => 2]]])
            ->assertJsonValidationErrors('tiers');                                           // ซ้ำ
        $this->putJson('/api/admin/tiers', ['tiers' => [['min_value' => 0, 'credits' => 0]]])
            ->assertJsonValidationErrors('tiers.0.credits');
        $this->putJson('/api/admin/tiers', ['tiers' => []])->assertJsonValidationErrors('tiers');

        $this->assertSame($before, CreditTier::count());                                     // ล้มเหลวแล้วของเดิมไม่หาย
    }

    // ================= แจก/หักเครดิตด้วยมือ =================

    public function test_admin_grants_and_deducts_credits_with_a_note(): void
    {
        Sanctum::actingAs($this->admin);

        $this->postJson("/api/admin/users/{$this->buyer->id}/credits", ['amount' => 20, 'note' => 'โปรโมชันพิเศษ'])
            ->assertOk()->assertJsonPath('credits', 50);
        $this->postJson("/api/admin/users/{$this->buyer->id}/credits", ['amount' => -15, 'note' => 'แก้ไขข้อผิดพลาด'])
            ->assertOk()->assertJsonPath('credits', 35);

        $this->assertDatabaseHas('credit_transactions', ['user_id' => $this->buyer->id, 'amount' => 20, 'type' => 'admin', 'note' => 'โปรโมชันพิเศษ', 'created_by' => $this->admin->id]);
        $this->assertDatabaseHas('credit_transactions', ['user_id' => $this->buyer->id, 'amount' => -15, 'balance_after' => 35]);
    }

    public function test_admin_credit_adjustment_rules(): void
    {
        Sanctum::actingAs($this->admin);
        $url = "/api/admin/users/{$this->buyer->id}/credits";

        $this->postJson($url, ['amount' => 5])->assertJsonValidationErrors('note');
        $this->postJson($url, ['amount' => 0, 'note' => 'x'])->assertJsonValidationErrors('amount');
        $this->postJson($url, ['amount' => 5000, 'note' => 'x'])->assertJsonValidationErrors('amount');
        $this->postJson($url, ['amount' => -31, 'note' => 'x'])->assertUnprocessable()->assertJsonPath('message', 'หักไม่ได้ ผู้ใช้มีเครดิตเพียง 30');
        $this->postJson("/api/admin/users/{$this->admin->id}/credits", ['amount' => 5, 'note' => 'x'])->assertUnprocessable(); // แอดมินไม่ใช้เครดิต

        $this->assertSame(30, $this->buyer->fresh()->credits);
    }

    // ================= ภาพรวมรายได้ =================

    public function test_dashboard_reports_real_revenue_and_pending_orders_and_the_nav_badge(): void
    {
        $a = $this->order();
        $b = $this->order(User::factory()->create());
        $this->order(User::factory()->create());                                           // ค้างรอตรวจ
        Sanctum::actingAs($this->admin);
        $this->postJson("/api/admin/credit-orders/{$a->id}/approve");
        $this->postJson("/api/admin/credit-orders/{$b->id}/reject", ['note' => 'x']);

        $this->getJson('/api/admin/stats')->assertOk()
            ->assertJsonPath('revenue.total', 50)
            ->assertJsonPath('revenue.last_30d', 50)
            ->assertJsonPath('revenue.orders_approved', 1)
            ->assertJsonPath('revenue.orders_pending', 1)
            ->assertJsonPath('revenue.credits_sold', 30);
        $this->getJson('/api/my/summary')->assertJsonPath('pending_orders', 1)->assertJsonPath('credits', 30);

        Sanctum::actingAs($this->buyer);
        $this->assertArrayNotHasKey('pending_orders', $this->getJson('/api/my/summary')->json());
    }
}
