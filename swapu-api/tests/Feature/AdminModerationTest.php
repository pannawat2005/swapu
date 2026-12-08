<?php

namespace Tests\Feature;

use App\Enums\ProductStatus;
use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use App\Models\UserNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

// หน้าแอดมิน: ประกาศหมดอายุ (ตัวกรอง + สถิติ) และการลบประกาศ/ระงับบัญชีพร้อมเหตุผล + แจ้งเตือนเจ้าของ
class AdminModerationTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $seller;

    protected function setUp(): void
    {
        parent::setUp();

        $this->admin = User::factory()->admin()->create();
        $this->seller = User::factory()->create();
    }

    private function product(array $attrs = []): Product
    {
        return Product::factory()->for($this->seller, 'owner')->create($attrs + [
            'category_id' => Category::factory()->create()->id,
            'status' => ProductStatus::Available,
            'expires_at' => now()->addDays(10),
        ]);
    }

    /** ว่าง 2 (ไม่หมดอายุ 1 + ไม่มีวันหมดอายุ 1), หมดอายุ 2, กำลังทำรายการ 1, ปิด 1 (หมดอายุแล้วด้วย แต่ไม่นับเป็นหมดอายุ), ถูกลบ 1 */
    private function seedListings(): array
    {
        return [
            'live' => $this->product(['title' => 'live']),
            'no_expiry' => $this->product(['title' => 'no-expiry', 'expires_at' => null]),
            'expired' => $this->product(['title' => 'expired', 'expires_at' => now()->subDay()]),
            'expired2' => $this->product(['title' => 'expired2', 'expires_at' => now()->subDays(40)]),
            'pending' => $this->product(['title' => 'pending', 'status' => ProductStatus::Pending]),
            'closed' => $this->product(['title' => 'closed', 'status' => ProductStatus::Closed, 'expires_at' => now()->subDay()]),
            'deleted' => tap($this->product(['title' => 'deleted']))->delete(),
        ];
    }

    private function titles(string $query): array
    {
        $rows = $this->getJson("/api/admin/products?{$query}")->assertOk()->json('data');

        return collect($rows)->pluck('title')->sort()->values()->all();
    }

    // ---------- ข้อ 1: หมดอายุ ----------

    public function test_expired_filter_and_available_filter_do_not_overlap(): void
    {
        $this->seedListings();
        Sanctum::actingAs($this->admin);

        $this->assertSame(['expired', 'expired2'], $this->titles('status=expired'));
        $this->assertSame(['live', 'no-expiry'], $this->titles('status=available'));
        $this->assertSame(['closed'], $this->titles('status=closed'));
        $this->getJson('/api/admin/products?status=bogus')->assertUnprocessable();
    }

    public function test_product_rows_include_expiry_fields(): void
    {
        ['live' => $live, 'expired' => $expired, 'closed' => $closed] = $this->seedListings();
        Sanctum::actingAs($this->admin);

        $rows = collect($this->getJson('/api/admin/products?per_page=50')->assertOk()->json('data'))->keyBy('id');

        $this->assertTrue($rows[$expired->id]['is_expired']);
        $this->assertNull($rows[$expired->id]['days_left']);
        $this->assertNotNull($rows[$expired->id]['expires_at']);

        $this->assertFalse($rows[$live->id]['is_expired']);
        $this->assertSame(10, $rows[$live->id]['days_left']);

        $this->assertFalse($rows[$closed->id]['is_expired'], 'ประกาศที่ปิดแล้วไม่นับเป็นหมดอายุ');
    }

    public function test_stats_split_expired_from_available_and_keep_deleted_separate(): void
    {
        $this->seedListings();
        Sanctum::actingAs($this->admin);

        $stats = $this->getJson('/api/admin/stats')->assertOk()->json();

        $this->assertSame(
            ['available' => 2, 'expired' => 2, 'pending' => 1, 'closed' => 1],
            $stats['products']['by_status'],
        );
        $this->assertSame(1, $stats['products']['deleted']);
        // KPI "ประกาศที่เปิดอยู่" ต้องเท่ากับ "ว่าง" ในกราฟ (เงื่อนไขเดียวกัน)
        $this->assertSame($stats['products']['by_status']['available'], $stats['overview']['kpi']['products']['value']);
    }

    // ---------- ข้อ 6: เหตุผล + แจ้งเตือน ----------

    public function test_admin_delete_requires_reason_then_stores_it_and_notifies_owner(): void
    {
        $product = $this->product(['title' => 'สมุด']);
        Sanctum::actingAs($this->admin);

        $this->deleteJson("/api/admin/products/{$product->id}")
            ->assertUnprocessable()
            ->assertJsonPath('errors.reason.0', 'กรุณาระบุเหตุผลที่ลบ (เจ้าของประกาศจะเห็นข้อความนี้)');
        $this->deleteJson("/api/admin/products/{$product->id}", ['reason' => '   '])->assertUnprocessable();
        $this->assertNotSoftDeleted($product);

        $this->deleteJson("/api/admin/products/{$product->id}", ['reason' => ' ขายของผิดกฎ '])->assertOk();

        $product = Product::withTrashed()->find($product->id);
        $this->assertSoftDeleted($product);
        $this->assertSame('ขายของผิดกฎ', $product->removed_reason);
        $this->assertSame($this->admin->id, $product->removed_by);

        $note = UserNotification::where('user_id', $this->seller->id)->sole();
        $this->assertSame('product_removed', $note->type);
        $this->assertSame("ประกาศ 'สมุด' ถูกลบโดยผู้ดูแลระบบ", $note->title);
        $this->assertSame('เหตุผล: ขายของผิดกฎ', $note->body);

        // กู้คืนแล้วล้างเหตุผล
        $this->postJson("/api/admin/products/{$product->id}/restore")->assertOk();
        $this->assertNull($product->fresh()->removed_reason);
    }

    public function test_admin_delete_route_is_admin_only(): void
    {
        $product = $this->product();
        Sanctum::actingAs(User::factory()->create());

        $this->deleteJson("/api/admin/products/{$product->id}", ['reason' => 'x'])->assertForbidden();
        $this->assertNotSoftDeleted($product);
    }

    public function test_suspend_requires_reason_then_stores_it_and_notifies_user(): void
    {
        Sanctum::actingAs($this->admin);

        $this->postJson("/api/admin/users/{$this->seller->id}/suspend")
            ->assertUnprocessable()
            ->assertJsonPath('errors.reason.0', 'กรุณาระบุเหตุผลที่ระงับบัญชี (ผู้ใช้จะเห็นข้อความนี้)');
        $this->assertFalse($this->seller->fresh()->isSuspended());

        $this->postJson("/api/admin/users/{$this->seller->id}/suspend", ['reason' => 'โกงผู้ซื้อ'])->assertOk();

        $this->assertSame('โกงผู้ซื้อ', $this->seller->fresh()->suspended_reason);
        $note = UserNotification::where('user_id', $this->seller->id)->sole();
        $this->assertSame('account_suspended', $note->type);
        $this->assertSame('เหตุผล: โกงผู้ซื้อ', $note->body);

        // ระงับซ้ำไม่ส่งแจ้งเตือนซ้ำ
        $this->postJson("/api/admin/users/{$this->seller->id}/suspend", ['reason' => 'อีกครั้ง'])->assertOk();
        $this->assertSame(1, UserNotification::where('user_id', $this->seller->id)->count());
    }

    // ---------- ข้อ 2: ข้อความ validation ภาษาไทย ----------

    public function test_validation_messages_are_thai(): void
    {
        Sanctum::actingAs($this->admin);

        $this->postJson('/api/admin/packages', ['name' => 'x', 'credits' => 'abc', 'price' => 99999999])
            ->assertUnprocessable()
            ->assertJsonPath('errors.credits.0', 'จำนวนเครดิต ต้องเป็นจำนวนเต็ม')
            ->assertJsonPath('errors.price.0', 'ราคา ต้องไม่เกิน 1000000');
    }
}
