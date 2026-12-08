<?php

namespace Tests\Feature;

use App\Enums\ProductStatus;
use App\Enums\ProductType;
use App\Enums\UserRole;
use App\Models\Category;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProductSchemaTest extends TestCase
{
    use RefreshDatabase;

    public function test_users_default_to_student_and_not_suspended(): void
    {
        $user = User::factory()->create()->fresh();

        $this->assertSame(UserRole::Student, $user->role);
        $this->assertFalse($user->isAdmin());
        $this->assertFalse($user->isSuspended());
        $this->assertTrue(User::factory()->admin()->create()->isAdmin());
        $this->assertTrue(User::factory()->suspended()->create()->isSuspended());
    }

    public function test_role_cannot_be_mass_assigned(): void
    {
        $user = new User(['name' => 'x', 'email' => 'x@x.com', 'role' => 'admin']);

        $this->assertNotSame(UserRole::Admin, $user->role);
    }

    public function test_product_relations_and_casts(): void
    {
        $product = Product::factory()
            ->has(ProductImage::factory()->count(2)->sequence(['position' => 2], ['position' => 1]), 'images')
            ->create()
            ->fresh();

        $this->assertSame(ProductType::Sale, $product->type);
        $this->assertSame(ProductStatus::Available, $product->status);
        $this->assertTrue($product->owner->is(User::first()));
        $this->assertSame([1, 2], $product->images->pluck('position')->all());
    }

    public function test_rent_product_keeps_price_and_deposit(): void
    {
        $product = Product::factory()->forRent()->create()->fresh();

        $this->assertSame(ProductType::Rent, $product->type);
        $this->assertNull($product->price);
        $this->assertGreaterThan(0, $product->rent_price_per_day);
        $this->assertGreaterThan(0, $product->deposit);
    }

    public function test_soft_deleted_product_is_hidden_but_kept(): void
    {
        Product::factory()->create()->delete();

        $this->assertSame(0, Product::count());
        $this->assertSame(1, Product::withTrashed()->count());
    }

    public function test_deleting_user_removes_their_products_and_images(): void
    {
        $image = ProductImage::factory()->create();
        $image->product->owner->delete();

        $this->assertDatabaseCount('products', 0);
        $this->assertDatabaseCount('product_images', 0);
    }

    public function test_category_with_products_cannot_be_deleted(): void
    {
        $category = Category::factory()->create();
        Product::factory()->create(['category_id' => $category->id]);

        $this->expectException(QueryException::class);
        $category->delete();
    }
}
