<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class WishlistTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        Sanctum::actingAs($this->user);
    }

    public function test_save_and_remove_a_product(): void
    {
        $product = Product::factory()->create();

        $this->putJson("/api/products/{$product->id}/wishlist")->assertOk()->assertJsonPath('wishlisted', true);
        $this->assertDatabaseHas('wishlists', ['user_id' => $this->user->id, 'product_id' => $product->id]);

        $this->deleteJson("/api/products/{$product->id}/wishlist")->assertOk()->assertJsonPath('wishlisted', false);
        $this->assertDatabaseCount('wishlists', 0);
    }

    public function test_saving_twice_is_harmless_and_removing_when_absent_too(): void
    {
        $product = Product::factory()->create();

        $this->putJson("/api/products/{$product->id}/wishlist")->assertOk();
        $this->putJson("/api/products/{$product->id}/wishlist")->assertOk();
        $this->assertDatabaseCount('wishlists', 1);

        $this->deleteJson("/api/products/{$product->id}/wishlist");
        $this->deleteJson("/api/products/{$product->id}/wishlist")->assertOk();
    }

    public function test_wishlist_is_per_user(): void
    {
        $product = Product::factory()->create();
        $this->putJson("/api/products/{$product->id}/wishlist");

        Sanctum::actingAs(User::factory()->create());
        $this->getJson('/api/my/wishlist')->assertJsonCount(0, 'data');
        $this->getJson("/api/products/{$product->id}")->assertJsonPath('data.wishlisted', false);
    }

    public function test_list_returns_saved_products_newest_first_with_flag(): void
    {
        $a = Product::factory()->create(['title' => 'A']);
        $b = Product::factory()->create(['title' => 'B']);
        $this->putJson("/api/products/{$a->id}/wishlist");
        $this->travel(1)->minutes();
        $this->putJson("/api/products/{$b->id}/wishlist");

        $this->getJson('/api/my/wishlist')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.title', 'B')
            ->assertJsonPath('data.1.title', 'A')
            ->assertJsonPath('data.0.wishlisted', true);
    }

    public function test_listing_and_detail_flag_saved_products(): void
    {
        $saved = Product::factory()->create(['title' => 'saved']);
        Product::factory()->create(['title' => 'not saved']);
        $this->putJson("/api/products/{$saved->id}/wishlist");

        $flags = collect($this->getJson('/api/products')->json('data'))->pluck('wishlisted', 'title');
        $this->assertTrue($flags['saved']);
        $this->assertFalse($flags['not saved']);

        $this->getJson("/api/products/{$saved->id}")->assertJsonPath('data.wishlisted', true);
    }

    public function test_deleted_products_disappear_from_the_wishlist(): void
    {
        $product = Product::factory()->create();
        $this->putJson("/api/products/{$product->id}/wishlist");
        $product->delete();

        $this->getJson('/api/my/wishlist')->assertJsonCount(0, 'data');
        $this->putJson("/api/products/{$product->id}/wishlist")->assertNotFound();
    }

    public function test_sold_products_stay_visible_in_the_wishlist(): void
    {
        $product = Product::factory()->status(\App\Enums\ProductStatus::Closed)->create();
        $this->putJson("/api/products/{$product->id}/wishlist");

        $this->getJson('/api/my/wishlist')->assertJsonCount(1, 'data')->assertJsonPath('data.0.status', 'closed');
    }

    public function test_requires_login(): void
    {
        $product = Product::factory()->create();
        $this->app['auth']->forgetGuards(); // ล้างผู้ใช้ที่จำลองไว้ใน setUp

        $this->putJson("/api/products/{$product->id}/wishlist")->assertUnauthorized();
        $this->getJson('/api/my/wishlist')->assertUnauthorized();
    }
}
