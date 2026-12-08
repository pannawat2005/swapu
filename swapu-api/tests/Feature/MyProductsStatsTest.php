<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Conversation;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

// สถิติในหน้า "ประกาศของฉัน": จำนวนเข้าชม (นับคนละครั้งต่อวัน) และจำนวนห้องแชท
class MyProductsStatsTest extends TestCase
{
    use RefreshDatabase;

    private User $seller;

    private Product $product;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seller = User::factory()->create();
        $this->product = Product::factory()->for($this->seller, 'owner')->create([
            'category_id' => Category::factory()->create()->id,
        ]);
    }

    private function mine(): array
    {
        Sanctum::actingAs($this->seller);

        return $this->getJson('/api/my/products')->assertOk()->json('data.0');
    }

    public function test_views_count_once_per_viewer_per_day_and_skip_owner(): void
    {
        $a = User::factory()->create();
        $b = User::factory()->create();

        Sanctum::actingAs($a);
        $this->getJson("/api/products/{$this->product->id}")->assertOk();
        $this->getJson("/api/products/{$this->product->id}")->assertOk(); // คนเดิมวันเดิม ไม่นับซ้ำ

        Sanctum::actingAs($b);
        $this->getJson("/api/products/{$this->product->id}")->assertOk();

        Sanctum::actingAs($this->seller);
        $this->getJson("/api/products/{$this->product->id}")->assertOk(); // เจ้าของไม่นับ

        $this->assertSame(2, $this->mine()['view_count']);
    }

    public function test_viewing_does_not_touch_updated_at(): void
    {
        $before = $this->product->fresh()->updated_at;
        $this->travel(5)->minutes();

        Sanctum::actingAs(User::factory()->create());
        $this->getJson("/api/products/{$this->product->id}")->assertOk();

        $this->assertEquals($before, $this->product->fresh()->updated_at);
    }

    public function test_chat_count_counts_conversations_of_the_product(): void
    {
        foreach (User::factory()->count(3)->create() as $buyer) {
            Conversation::create(['product_id' => $this->product->id, 'buyer_id' => $buyer->id]);
        }

        $row = $this->mine();
        $this->assertSame(3, $row['chat_count']);
        $this->assertSame(0, $row['view_count']);
    }

    public function test_stats_are_not_exposed_to_other_users(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $row = $this->getJson('/api/products')->assertOk()->json('data.0');
        $this->assertArrayNotHasKey('view_count', $row);
        $this->assertArrayNotHasKey('chat_count', $row);
    }
}
