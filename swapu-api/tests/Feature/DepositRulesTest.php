<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

// ช่วงเงินมัดจำของของให้เช่า ตามมูลค่าสินค้า (ตาราง deposit_tiers ค่าเริ่มต้นจาก migration)
// ต่ำกว่า 1,000 = 0-100%, 1,000-4,999 = 20-100%, 5,000 ขึ้นไป = 30-100%
class DepositRulesTest extends TestCase
{
    use RefreshDatabase;

    private function rent(array $overrides = []): array
    {
        return array_merge([
            'title' => 'กล้อง',
            'category_id' => Category::factory()->create()->id,
            'type' => 'rent',
            'rent_price_per_day' => 300,
            'item_value' => 15000,
            'deposit' => 4500,
        ], $overrides);
    }

    public function test_deposit_must_be_within_the_range_for_the_item_value(): void
    {
        Sanctum::actingAs(User::factory()->create(['credits' => 100]));

        $this->postJson('/api/products', $this->rent(['deposit' => 4499]))->assertJsonValidationErrors('deposit');
        $this->postJson('/api/products', $this->rent(['deposit' => 15001]))->assertJsonValidationErrors('deposit');
        $this->postJson('/api/products', $this->rent(['deposit' => 4500]))->assertCreated()->assertJsonPath('data.item_value', 15000);
        $this->postJson('/api/products', $this->rent(['deposit' => 15000]))->assertCreated();
    }

    public function test_cheap_items_may_have_no_deposit_and_mid_items_need_twenty_percent(): void
    {
        Sanctum::actingAs(User::factory()->create(['credits' => 100]));

        $this->postJson('/api/products', $this->rent(['item_value' => 800, 'deposit' => 0]))->assertCreated();
        $this->postJson('/api/products', $this->rent(['item_value' => 2000, 'deposit' => 399]))->assertJsonValidationErrors('deposit');
        $this->postJson('/api/products', $this->rent(['item_value' => 2000, 'deposit' => 400]))->assertCreated();
    }

    public function test_error_message_shows_the_allowed_range_in_thai(): void
    {
        Sanctum::actingAs(User::factory()->create(['credits' => 100]));

        $this->postJson('/api/products', $this->rent(['deposit' => 100]))
            ->assertJsonPath('errors.deposit.0', 'มัดจำต้องอยู่ระหว่าง ฿4,500 – ฿15,000 (30–100% ของมูลค่าสินค้า ฿15,000)');
    }

    public function test_item_value_is_required_for_rent_and_cleared_for_sale(): void
    {
        $me = User::factory()->create(['credits' => 100]);
        Sanctum::actingAs($me);

        $this->postJson('/api/products', $this->rent(['item_value' => null]))->assertJsonValidationErrors('item_value');

        $id = $this->postJson('/api/products', $this->rent())->json('data.id');
        $this->patchJson("/api/products/{$id}", ['type' => 'sale', 'price' => 9000])->assertOk()->assertJsonPath('data.item_value', null);
    }

    public function test_old_rent_listings_without_value_keep_working_until_edited_in_the_form(): void
    {
        $me = User::factory()->create();
        Sanctum::actingAs($me);
        $old = Product::factory()->forRent()->for($me, 'owner')->create(['deposit' => 99999, 'item_value' => null]);

        // เปลี่ยนแค่สถานะได้ตามเดิม
        $this->patchJson("/api/products/{$old->id}", ['status' => 'pending'])->assertOk();
        // แก้จากฟอร์ม (ส่ง title) ต้องกรอกมูลค่า และมัดจำต้องอยู่ในช่วง
        $this->patchJson("/api/products/{$old->id}", ['title' => 'ใหม่'])->assertJsonValidationErrors('item_value');
        $this->patchJson("/api/products/{$old->id}", ['title' => 'ใหม่', 'item_value' => 5000])->assertJsonValidationErrors('deposit');
        $this->patchJson("/api/products/{$old->id}", ['title' => 'ใหม่', 'item_value' => 5000, 'deposit' => 2000])->assertOk();
    }

    public function test_credit_cost_uses_item_value_for_rent(): void
    {
        Sanctum::actingAs(User::factory()->create());

        // มูลค่า 15,000 ต้องได้อัตราเครดิตเดียวกับของขายราคา 15,000
        $sale = $this->getJson('/api/pricing/quote?type=sale&price=15000')->json('credits');
        $this->getJson('/api/pricing/quote?type=rent&rent_price_per_day=300&deposit=4500&item_value=15000')
            ->assertJsonPath('credits', $sale);
    }

    public function test_pricing_lists_deposit_tiers_and_admin_can_replace_them(): void
    {
        Sanctum::actingAs(User::factory()->create());
        $this->getJson('/api/pricing')->assertJsonCount(3, 'deposit_tiers')->assertJsonPath('deposit_tiers.2.min_percent', 30);
        $this->putJson('/api/admin/deposit-tiers', ['tiers' => [['min_value' => 0, 'min_percent' => 0, 'max_percent' => 100]]])->assertForbidden();

        Sanctum::actingAs(User::factory()->create(['role' => 'admin']));
        $this->putJson('/api/admin/deposit-tiers', ['tiers' => [['min_value' => 100, 'min_percent' => 0, 'max_percent' => 100]]])
            ->assertJsonValidationErrors('tiers');
        $this->putJson('/api/admin/deposit-tiers', ['tiers' => [['min_value' => 0, 'min_percent' => 60, 'max_percent' => 50]]])
            ->assertJsonValidationErrors('tiers');
        $this->putJson('/api/admin/deposit-tiers', ['tiers' => [
            ['min_value' => 0, 'min_percent' => 10, 'max_percent' => 80],
        ]])->assertOk()->assertJsonCount(1);

        Sanctum::actingAs(User::factory()->create(['credits' => 100]));
        $this->postJson('/api/products', $this->rent(['item_value' => 1000, 'deposit' => 900]))->assertJsonValidationErrors('deposit');
        $this->postJson('/api/products', $this->rent(['item_value' => 1000, 'deposit' => 800]))->assertCreated();
    }
}
