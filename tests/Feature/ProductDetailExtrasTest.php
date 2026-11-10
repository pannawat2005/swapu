<?php

namespace Tests\Feature;

use App\Enums\ProductStatus;
use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProductDetailExtrasTest extends TestCase
{
    use RefreshDatabase;

    private User $seller;
    private Category $category;
    private Product $product;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seller = User::factory()->create();
        $this->category = Category::factory()->create();
        $this->product = Product::factory()->for($this->seller, 'owner')->create(['category_id' => $this->category->id]);
    }

    private function mk(array $attrs = [], ?User $owner = null): Product
    {
        return Product::factory()->for($owner ?? $this->seller, 'owner')->create($attrs + ['category_id' => $this->category->id]);
    }

    private function related(): array
    {
        Sanctum::actingAs(User::factory()->create());

        return $this->getJson("/api/products/{$this->product->id}/related")->assertOk()->json();
    }

    // ---------- สภาพสินค้า / จุดนัดรับ ----------

    public function test_condition_and_pickup_point_are_saved_and_shown(): void
    {
        Sanctum::actingAs($this->seller);

        $id = $this->postJson('/api/products', [
            'title' => 'เครื่องคิดเลข', 'category_id' => $this->category->id, 'type' => 'sale', 'price' => 100,
            'condition' => 'like_new', 'pickup_point' => 'โรงอาหารคณะวิศวะ',
        ])->assertCreated()->assertJsonPath('data.condition', 'like_new')->json('data.id');

        $this->getJson("/api/products/{$id}")
            ->assertJsonPath('data.condition', 'like_new')
            ->assertJsonPath('data.pickup_point', 'โรงอาหารคณะวิศวะ');
    }

    public function test_both_fields_are_optional_and_validated(): void
    {
        Sanctum::actingAs($this->seller);
        $base = ['title' => 'A', 'category_id' => $this->category->id, 'type' => 'sale', 'price' => 10];

        $this->postJson('/api/products', $base)->assertCreated()->assertJsonPath('data.condition', null);
        $this->postJson('/api/products', $base + ['condition' => 'perfect'])->assertUnprocessable()->assertJsonValidationErrors('condition');
        $this->postJson('/api/products', $base + ['pickup_point' => str_repeat('ก', 101)])->assertUnprocessable()->assertJsonValidationErrors('pickup_point');
    }

    public function test_condition_can_be_edited_and_cleared(): void
    {
        Sanctum::actingAs($this->seller);

        $this->patchJson("/api/products/{$this->product->id}", ['condition' => 'good', 'pickup_point' => 'ห้องสมุด'])->assertOk();
        $this->assertSame('good', $this->product->fresh()->condition);

        $this->patchJson("/api/products/{$this->product->id}", ['condition' => null, 'pickup_point' => null])->assertOk();
        $this->assertNull($this->product->fresh()->condition);
    }

    // ---------- สินค้าอื่น / สินค้าคล้ายกัน ----------

    public function test_seller_row_has_the_sellers_other_available_listings_only(): void
    {
        $other = $this->mk(['title' => 'ของอื่นของผู้ขาย']);
        $this->mk(['status' => ProductStatus::Closed]);                         // ขายแล้ว
        $this->mk()->forceFill(['expires_at' => now()->subDay()])->save();       // หมดอายุ
        $this->mk([], User::factory()->create());                               // ของคนอื่น (ไปอยู่แถวคล้ายกัน)

        $res = $this->related();

        $this->assertSame([$other->id], collect($res['seller'])->pluck('id')->all());
        $this->assertNotContains($this->product->id, collect($res['seller'])->pluck('id')->all());
    }

    public function test_similar_row_is_same_category_from_other_sellers(): void
    {
        $mine = $this->mk();                                                     // ของผู้ขายคนเดิม ไม่อยู่ในแถวคล้ายกัน
        $theirs = $this->mk([], User::factory()->create());
        Product::factory()->create();                                           // คนละหมวด

        $res = $this->related();

        $this->assertSame([$theirs->id], collect($res['similar'])->pluck('id')->all());
        $this->assertContains($mine->id, collect($res['seller'])->pluck('id')->all());
    }

    public function test_suspended_sellers_are_hidden_from_the_similar_row(): void
    {
        $suspended = User::factory()->create(['suspended_at' => now()]);
        $this->mk([], $suspended);

        $this->assertSame([], $this->related()['similar']);
    }

    public function test_related_is_capped_and_flags_wishlisted(): void
    {
        $other = User::factory()->create();
        foreach (range(1, 10) as $i) {
            $this->mk([], $other);
        }
        $viewer = User::factory()->create();
        $first = Product::where('user_id', $other->id)->latest('id')->first();
        $viewer->wishlist()->attach($first->id);

        Sanctum::actingAs($viewer);
        $res = $this->getJson("/api/products/{$this->product->id}/related")->assertOk()->json();

        $this->assertCount(8, $res['similar']);
        $this->assertTrue($res['similar'][0]['wishlisted']);
    }

    public function test_related_requires_login(): void
    {
        $this->getJson("/api/products/{$this->product->id}/related")->assertUnauthorized();
    }
}
