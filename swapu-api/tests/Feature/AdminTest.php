<?php

namespace Tests\Feature;

use App\Enums\ProductStatus;
use App\Enums\RentalStatus;
use App\Models\Category;
use App\Models\Product;
use App\Models\Rental;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        $this->admin = User::factory()->admin()->create();
    }

    private function asAdmin(): void
    {
        Sanctum::actingAs($this->admin);
    }

    // ---------- สิทธิ์ ----------

    public function test_every_admin_route_rejects_regular_students(): void
    {
        Sanctum::actingAs(User::factory()->create());
        $user = User::factory()->create();
        $product = Product::factory()->create();
        $category = Category::factory()->create();

        $this->getJson('/api/admin/stats')->assertForbidden();
        $this->getJson('/api/admin/users')->assertForbidden();
        $this->postJson("/api/admin/users/{$user->id}/suspend")->assertForbidden();
        $this->postJson("/api/admin/users/{$user->id}/unsuspend")->assertForbidden();
        $this->getJson('/api/admin/products')->assertForbidden();
        $this->postJson("/api/admin/products/{$product->id}/restore")->assertForbidden();
        $this->getJson('/api/admin/categories')->assertForbidden();
        $this->postJson('/api/admin/categories', ['name' => 'x'])->assertForbidden();
        $this->putJson("/api/admin/categories/{$category->id}", ['name' => 'x'])->assertForbidden();
        $this->deleteJson("/api/admin/categories/{$category->id}")->assertForbidden();

        $this->assertFalse($user->fresh()->isSuspended());
        $this->assertDatabaseHas('categories', ['id' => $category->id]);
    }

    public function test_admin_routes_require_login(): void
    {
        $this->getJson('/api/admin/stats')->assertUnauthorized();
    }

    public function test_suspended_admin_is_blocked_too(): void
    {
        Sanctum::actingAs(User::factory()->admin()->suspended()->create());

        $this->getJson('/api/admin/stats')->assertForbidden()->assertJsonPath('code', 'suspended');
    }

    // ---------- Dashboard ----------

    public function test_stats_count_everything(): void
    {
        $owner = User::factory()->create();
        User::factory()->suspended()->create();
        Product::factory()->count(2)->for($owner, 'owner')->create();
        Product::factory()->forRent()->for($owner, 'owner')->create();
        Product::factory()->status(ProductStatus::Closed)->create();
        Product::factory()->create()->delete();
        $rental = Rental::factory()->create();
        Rental::factory()->status(RentalStatus::Approved)->create();
        $this->asAdmin();

        $this->getJson('/api/admin/stats')
            ->assertOk()
            ->assertJsonPath('users.suspended', 1)
            ->assertJsonPath('users.admins', 1)
            ->assertJsonPath('products.deleted', 1)
            ->assertJsonPath('products.by_type.rent', 3) // 1 ที่สร้างเอง + 2 จาก RentalFactory (สร้างสินค้าเช่าให้เอง)
            ->assertJsonPath('products.by_type.sale', 3) // ปกติ 2 + ขายแล้ว 1 (ที่ถูกลบไม่นับ)
            ->assertJsonPath('rentals.total', 2)
            ->assertJsonPath('rentals.by_status.pending', 1)
            ->assertJsonPath('rentals.by_status.approved', 1);
    }

    // ---------- ผู้ใช้ ----------

    public function test_user_list_search_and_filters(): void
    {
        User::factory()->create(['name' => 'สมชาย', 'email' => 's1111111111111@email.kmutnb.ac.th']);
        User::factory()->create(['name' => 'สมหญิง', 'email' => 's2222222222222@email.kmutnb.ac.th']);
        User::factory()->suspended()->create(['name' => 'ถูกระงับ']);
        $this->asAdmin();

        $this->getJson('/api/admin/users?'.http_build_query(['q' => 'สมชาย']))->assertJsonCount(1, 'data');
        $this->getJson('/api/admin/users?q=s2222')->assertJsonCount(1, 'data');
        $this->getJson('/api/admin/users?status=suspended')->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'ถูกระงับ');
        $this->getJson('/api/admin/users?status=admin')->assertJsonCount(1, 'data');
        $this->getJson('/api/admin/users?status=hack')->assertUnprocessable();
        $this->getJson('/api/admin/users?q='.urlencode('%'))->assertJsonCount(0, 'data');
    }

    public function test_user_list_shows_counts_and_hides_secrets(): void
    {
        $user = User::factory()->create();
        Product::factory()->count(2)->for($user, 'owner')->create();
        Rental::factory()->create(['renter_id' => $user->id]);
        $this->asAdmin();

        $row = collect($this->getJson('/api/admin/users')->json('data'))->firstWhere('id', $user->id);
        $this->assertSame(2, $row['products_count']);
        $this->assertSame(1, $row['rentals_count']);
        $this->assertArrayNotHasKey('password', $row);
        $this->assertArrayNotHasKey('remember_token', $row);
    }

    public function test_suspend_blocks_user_and_revokes_tokens_then_unsuspend_restores(): void
    {
        $user = User::factory()->create();
        $user->createToken('a');
        $this->asAdmin();

        $this->postJson("/api/admin/users/{$user->id}/suspend", ['reason' => 'สแปม'])
            ->assertOk()
            ->assertJsonPath('id', $user->id)
            ->assertJsonPath('suspended_reason', 'สแปม');
        $this->assertTrue($user->fresh()->isSuspended());
        $this->assertSame(0, $user->tokens()->count());

        $this->postJson("/api/admin/users/{$user->id}/unsuspend")->assertOk()->assertJsonPath('suspended_reason', null);
        $this->assertFalse($user->fresh()->isSuspended());
    }

    public function test_admins_cannot_be_suspended_including_self(): void
    {
        $other = User::factory()->admin()->create();
        $this->asAdmin();

        $this->postJson("/api/admin/users/{$this->admin->id}/suspend", ['reason' => 'x'])->assertUnprocessable();
        $this->postJson("/api/admin/users/{$other->id}/suspend", ['reason' => 'x'])
            ->assertUnprocessable()
            ->assertJsonPath('message', 'ระงับบัญชีแอดมินไม่ได้');
        $this->assertFalse($other->fresh()->isSuspended());
    }

    // ---------- ประกาศ ----------

    public function test_admin_product_list_filters_and_shows_owner_and_deleted(): void
    {
        $live = Product::factory()->create(['title' => 'ของปกติ']);
        $closed = Product::factory()->status(ProductStatus::Closed)->create(['title' => 'ขายแล้ว']);
        $gone = Product::factory()->create(['title' => 'ถูกลบ']);
        $gone->delete();
        $this->asAdmin();

        $this->getJson('/api/admin/products')->assertOk()->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.owner.email', $closed->owner->email);
        $this->getJson('/api/admin/products?deleted=only')->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.title', 'ถูกลบ');
        $this->getJson('/api/admin/products?deleted=with')->assertJsonCount(3, 'data');
        $this->getJson('/api/admin/products?status=closed')->assertJsonCount(1, 'data');
        $this->getJson('/api/admin/products?'.http_build_query(['q' => 'ปกติ']))->assertJsonCount(1, 'data');
        $this->getJson('/api/admin/products?deleted=zzz')->assertUnprocessable();
    }

    public function test_admin_can_delete_via_existing_endpoint_and_restore(): void
    {
        $product = Product::factory()->create();
        $this->asAdmin();

        $this->deleteJson("/api/products/{$product->id}")->assertOk();
        $this->assertSoftDeleted($product);

        $this->postJson("/api/admin/products/{$product->id}/restore")->assertOk();
        $this->assertNotSoftDeleted($product);

        $this->postJson("/api/admin/products/{$product->id}/restore")->assertNotFound(); // ไม่ได้ถูกลบ
    }

    // ---------- หมวดหมู่ ----------

    public function test_category_crud(): void
    {
        $this->asAdmin();

        $created = $this->postJson('/api/admin/categories', ['name' => 'ของสะสม'])
            ->assertCreated()
            ->assertJsonPath('name', 'ของสะสม')
            ->assertJsonPath('products_count', 0);
        $id = $created->json('id');
        $slug = $created->json('slug');
        $this->assertNotSame('', $slug);

        $this->putJson("/api/admin/categories/{$id}", ['name' => 'ของสะสมและโมเดล'])
            ->assertOk()->assertJsonPath('name', 'ของสะสมและโมเดล')->assertJsonPath('slug', $slug); // slug ไม่เปลี่ยน

        $this->deleteJson("/api/admin/categories/{$id}")->assertOk();
        $this->assertDatabaseMissing('categories', ['id' => $id]);
    }

    public function test_thai_names_get_unique_slugs(): void
    {
        $this->asAdmin();

        $a = $this->postJson('/api/admin/categories', ['name' => 'หมวดหนึ่ง'])->json('slug');
        $b = $this->postJson('/api/admin/categories', ['name' => 'หมวดสอง'])->json('slug');

        $this->assertNotSame($a, $b);
    }

    public function test_category_validation_in_thai(): void
    {
        Category::factory()->create(['name' => 'ซ้ำ']);
        $other = Category::factory()->create(['name' => 'อีกอัน']);
        $this->asAdmin();

        $this->postJson('/api/admin/categories', [])->assertJsonPath('errors.name.0', 'กรุณาระบุชื่อหมวดหมู่');
        $this->postJson('/api/admin/categories', ['name' => 'ซ้ำ'])->assertJsonPath('errors.name.0', 'มีหมวดหมู่ชื่อนี้อยู่แล้ว');
        $this->postJson('/api/admin/categories', ['name' => str_repeat('ก', 101)])->assertJsonValidationErrors('name');
        $this->putJson("/api/admin/categories/{$other->id}", ['name' => 'ซ้ำ'])->assertJsonValidationErrors('name');
        $this->putJson("/api/admin/categories/{$other->id}", ['name' => 'อีกอัน'])->assertOk(); // ชื่อเดิมของตัวเองไม่นับซ้ำ
    }

    public function test_cannot_delete_category_with_products_including_deleted_ones(): void
    {
        $category = Category::factory()->create();
        $this->asAdmin();

        Product::factory()->create(['category_id' => $category->id]);
        $this->deleteJson("/api/admin/categories/{$category->id}")->assertUnprocessable();

        Product::query()->delete(); // soft delete: แถวยังอยู่ ยังอ้างอิงหมวดนี้
        $this->deleteJson("/api/admin/categories/{$category->id}")
            ->assertUnprocessable()
            ->assertJsonPath('message', fn ($m) => str_contains($m, '1 รายการ'));
        $this->assertDatabaseHas('categories', ['id' => $category->id]);
    }

    public function test_category_list_includes_product_counts(): void
    {
        $category = Category::factory()->create();
        Product::factory()->count(2)->create(['category_id' => $category->id]);
        $this->asAdmin();

        $row = collect($this->getJson('/api/admin/categories')->json())->firstWhere('id', $category->id);
        $this->assertSame(2, $row['products_count']);
    }
}
