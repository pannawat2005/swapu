<?php

namespace Tests\Feature;

use App\Enums\ProductStatus;
use App\Models\Category;
use App\Models\CreditTransaction;
use App\Models\Product;
use App\Models\User;
use App\Services\CreditService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CreditsTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create();
        Sanctum::actingAs($this->user);
    }

    private function sale(int $price, array $extra = []): array
    {
        return array_merge([
            'title' => 'ของทดสอบ',
            'category_id' => Category::factory()->create()->id,
            'type' => 'sale',
            'price' => $price,
        ], $extra);
    }

    private function setCredits(User $user, int $credits): void
    {
        $user->forceFill(['credits' => $credits])->save();
    }

    // ---------- เครดิตต้อนรับ ----------

    public function test_every_new_account_gets_the_welcome_credits_with_a_ledger_row(): void
    {
        $fresh = User::factory()->create();

        $this->assertSame(30, $fresh->fresh()->credits);
        $this->assertDatabaseHas('credit_transactions', [
            'user_id' => $fresh->id, 'amount' => 30, 'balance_after' => 30, 'type' => 'welcome',
        ]);
    }

    public function test_the_welcome_amount_is_configurable(): void
    {
        config(['swapu.welcome_credits' => 5]);

        $this->assertSame(5, User::factory()->create()->fresh()->credits);

        config(['swapu.welcome_credits' => 0]);
        $none = User::factory()->create();
        $this->assertSame(0, $none->fresh()->credits);
        $this->assertDatabaseMissing('credit_transactions', ['user_id' => $none->id]);
    }

    // ---------- อัตราเครดิตตามมูลค่า ----------

    public function test_cost_follows_the_value_tiers_at_every_boundary(): void
    {
        $credits = app(CreditService::class);
        $type = \App\Enums\ProductType::Sale;

        foreach ([[0, 1], [499, 1], [500, 2], [1999, 2], [2000, 4], [9999, 4], [10000, 8], [49999, 8], [50000, 15], [9999999, 15]] as [$price, $cost]) {
            $this->assertSame($cost, $credits->costFor($type, $price, null, 0), "ราคา {$price}");
        }
    }

    public function test_rent_value_uses_the_deposit_or_ten_days_of_rent(): void
    {
        $credits = app(CreditService::class);
        $rent = \App\Enums\ProductType::Rent;

        $this->assertSame(2, $credits->costFor($rent, null, 50, 800));    // มัดจำ 800 -> อัตรา 500+
        $this->assertSame(1, $credits->costFor($rent, null, 30, 0));      // ไม่มีมัดจำ: 30x10 = 300
        $this->assertSame(2, $credits->costFor($rent, null, 60, 0));      // 60x10 = 600
    }

    // ---------- ลงประกาศ ----------

    public function test_creating_a_listing_spends_credits_and_sets_the_expiry(): void
    {
        $res = $this->postJson('/api/products', $this->sale(3000))
            ->assertCreated()
            ->assertJsonPath('data.expired', false)
            ->assertJsonPath('data.days_left', 30);

        $this->assertSame(26, $this->user->fresh()->credits);          // 30 - 4 (มูลค่า 2,000+)
        $product = Product::find($res->json('data.id'));
        $this->assertSame(4, $product->credits_paid);
        $this->assertEqualsWithDelta(30, now()->diffInDays($product->expires_at), 0.1);
        $this->assertDatabaseHas('credit_transactions', [
            'user_id' => $this->user->id, 'amount' => -4, 'balance_after' => 26, 'type' => 'listing', 'product_id' => $product->id,
        ]);
    }

    public function test_not_enough_credits_blocks_the_listing_and_changes_nothing(): void
    {
        $this->setCredits($this->user, 3);

        $this->postJson('/api/products', $this->sale(12000))      // ต้องใช้ 8
            ->assertStatus(402)
            ->assertJsonPath('code', 'insufficient_credits')
            ->assertJsonPath('required', 8)
            ->assertJsonPath('balance', 3);

        $this->assertDatabaseCount('products', 0);
        $this->assertSame(3, $this->user->fresh()->credits);
        $this->assertDatabaseMissing('credit_transactions', ['type' => 'listing']);
    }

    public function test_exactly_enough_credits_works_and_leaves_zero(): void
    {
        $this->setCredits($this->user, 2);

        $this->postJson('/api/products', $this->sale(800))->assertCreated();
        $this->assertSame(0, $this->user->fresh()->credits);
        $this->postJson('/api/products', $this->sale(100))->assertStatus(402);
    }

    public function test_admins_list_for_free(): void
    {
        $admin = User::factory()->admin()->create();
        Sanctum::actingAs($admin);
        $before = $admin->fresh()->credits;

        $this->postJson('/api/products', $this->sale(60000))->assertCreated();

        $this->assertSame($before, $admin->fresh()->credits);
        $this->assertDatabaseMissing('credit_transactions', ['type' => 'listing']);
        $this->assertSame(0, Product::first()->credits_paid);
    }

    public function test_failed_validation_does_not_charge(): void
    {
        $this->postJson('/api/products', $this->sale(3000, ['title' => '']))->assertUnprocessable();

        $this->assertSame(30, $this->user->fresh()->credits);
    }

    // ---------- แก้ราคาแล้วเก็บส่วนต่าง ----------

    public function test_raising_the_value_charges_only_the_difference(): void
    {
        $id = $this->postJson('/api/products', $this->sale(100))->json('data.id');   // 1 เครดิต
        $this->assertSame(29, $this->user->fresh()->credits);

        $this->patchJson("/api/products/{$id}", ['price' => 15000])->assertOk();      // อัตรา 8 -> จ่ายเพิ่ม 7

        $this->assertSame(22, $this->user->fresh()->credits);
        $this->assertSame(8, Product::find($id)->credits_paid);
        $this->assertDatabaseHas('credit_transactions', ['user_id' => $this->user->id, 'amount' => -7, 'type' => 'upgrade']);
    }

    public function test_lowering_the_price_does_not_refund_and_does_not_charge_again_when_raised_back(): void
    {
        $id = $this->postJson('/api/products', $this->sale(15000))->json('data.id');  // 8
        $this->assertSame(22, $this->user->fresh()->credits);

        $this->patchJson("/api/products/{$id}", ['price' => 100])->assertOk();
        $this->assertSame(22, $this->user->fresh()->credits);                         // ไม่คืน

        $this->patchJson("/api/products/{$id}", ['price' => 15000])->assertOk();
        $this->assertSame(22, $this->user->fresh()->credits);                         // จ่ายครบรอบนี้แล้ว ไม่เก็บซ้ำ
    }

    public function test_a_price_hike_without_enough_credits_is_rejected_and_rolled_back(): void
    {
        $id = $this->postJson('/api/products', $this->sale(100))->json('data.id');
        $this->setCredits($this->user, 2);

        $this->patchJson("/api/products/{$id}", ['price' => 60000])      // ต้องจ่ายเพิ่ม 14
            ->assertStatus(402)
            ->assertJsonPath('code', 'insufficient_credits');

        $this->assertSame(100, Product::find($id)->price);                // ราคาไม่ถูกเปลี่ยน
        $this->assertSame(2, $this->user->fresh()->credits);
    }

    public function test_an_admin_editing_someone_elses_listing_is_not_charged_to_the_owner(): void
    {
        $id = $this->postJson('/api/products', $this->sale(100))->json('data.id');
        $left = $this->user->fresh()->credits;

        Sanctum::actingAs(User::factory()->admin()->create());
        $this->patchJson("/api/products/{$id}", ['price' => 60000])->assertOk();

        $this->assertSame($left, $this->user->fresh()->credits);
    }

    public function test_status_only_edits_are_free(): void
    {
        $id = $this->postJson('/api/products', $this->sale(3000))->json('data.id');
        $left = $this->user->fresh()->credits;

        $this->patchJson("/api/products/{$id}", ['status' => 'pending'])->assertOk();
        $this->assertSame($left, $this->user->fresh()->credits);
    }

    // ---------- หมดอายุ + ต่ออายุ ----------

    public function test_expired_listings_leave_the_market_but_stay_in_my_listings(): void
    {
        $live = Product::factory()->for($this->user, 'owner')->create(['title' => 'ยังไม่หมด']);
        $gone = Product::factory()->expired()->for($this->user, 'owner')->create(['title' => 'หมดอายุแล้ว']);

        $titles = collect($this->getJson('/api/products')->json('data'))->pluck('title');
        $this->assertTrue($titles->contains('ยังไม่หมด'));
        $this->assertFalse($titles->contains('หมดอายุแล้ว'));

        $this->assertSame(2, count($this->getJson('/api/my/products')->json('data')));
        $this->getJson("/api/products/{$gone->id}")->assertOk()->assertJsonPath('data.expired', true)->assertJsonPath('data.days_left', 0);
    }

    public function test_cannot_chat_or_rent_an_expired_listing(): void
    {
        $other = Product::factory()->expired()->create();
        $rent = Product::factory()->forRent()->expired()->create();

        $this->postJson("/api/products/{$other->id}/conversations")->assertUnprocessable();
        $this->postJson("/api/products/{$rent->id}/rentals", [
            'start_date' => now('Asia/Bangkok')->addDay()->toDateString(), 'end_date' => now('Asia/Bangkok')->addDays(2)->toDateString(),
        ])->assertUnprocessable();
    }

    public function test_renewing_an_expired_listing_counts_from_today_and_charges(): void
    {
        $product = Product::factory()->expired()->for($this->user, 'owner')->create(['price' => 800, 'credits_paid' => 2]);

        $this->postJson("/api/products/{$product->id}/renew")
            ->assertOk()
            ->assertJsonPath('data.expired', false)
            ->assertJsonPath('data.days_left', 30);

        $this->assertSame(28, $this->user->fresh()->credits);
        $this->assertDatabaseHas('credit_transactions', ['user_id' => $this->user->id, 'amount' => -2, 'type' => 'renewal', 'product_id' => $product->id]);
    }

    public function test_renewing_early_extends_from_the_current_expiry(): void
    {
        $product = Product::factory()->for($this->user, 'owner')->create(['price' => 100, 'expires_at' => now()->addDays(10)]);

        $this->postJson("/api/products/{$product->id}/renew")->assertOk()->assertJsonPath('data.days_left', 40);
    }

    public function test_renew_uses_the_current_rate_and_is_blocked_without_credits(): void
    {
        $product = Product::factory()->expired()->for($this->user, 'owner')->create(['price' => 12000]);
        $this->setCredits($this->user, 7);

        $this->postJson("/api/products/{$product->id}/renew")->assertStatus(402)->assertJsonPath('required', 8);
        $this->assertTrue($product->fresh()->isExpired());
        $this->assertSame(7, $this->user->fresh()->credits);
    }

    public function test_only_the_owner_can_renew_and_closed_listings_cannot(): void
    {
        $theirs = Product::factory()->expired()->create();
        $this->postJson("/api/products/{$theirs->id}/renew")->assertForbidden();

        $closed = Product::factory()->status(ProductStatus::Closed)->for($this->user, 'owner')->create();
        $this->postJson("/api/products/{$closed->id}/renew")->assertUnprocessable();
        $this->assertSame(30, $this->user->fresh()->credits);
    }

    // ---------- ประวัติ + ราคา ----------

    public function test_credit_history_lists_newest_first_with_balance(): void
    {
        $this->postJson('/api/products', $this->sale(100, ['title' => 'ชิ้นแรก']));

        $res = $this->getJson('/api/my/credits')->assertOk()->assertJsonPath('balance', 29);
        $rows = $res->json('transactions.data');
        $this->assertSame('listing', $rows[0]['type']);
        $this->assertSame(-1, $rows[0]['amount']);
        $this->assertSame('ชิ้นแรก', $rows[0]['product']['title']);
        $this->assertSame('welcome', $rows[1]['type']);
    }

    public function test_pricing_shows_tiers_active_packages_and_the_balance(): void
    {
        \App\Models\CreditPackage::query()->first()->update(['is_active' => false]);

        $res = $this->getJson('/api/pricing')->assertOk()
            ->assertJsonPath('balance', 30)
            ->assertJsonPath('welcome_credits', 30)
            ->assertJsonPath('listing_days', 30)
            ->assertJsonPath('tiers.0.min_value', 0);

        $this->assertCount(2, $res->json('packages'));                    // แพ็กที่ปิดอยู่ไม่โชว์
        $this->assertFalse($res->json('payments_ready'));
    }

    public function test_quote_tells_the_cost_before_posting(): void
    {
        $this->getJson('/api/pricing/quote?type=sale&price=2500')->assertOk()->assertJsonPath('credits', 4)->assertJsonPath('balance', 30);
        $this->getJson('/api/pricing/quote?type=rent&rent_price_per_day=40&deposit=1000')->assertJsonPath('credits', 2);
        $this->getJson('/api/pricing/quote?type=bogus')->assertUnprocessable();

        Sanctum::actingAs(User::factory()->admin()->create());
        $this->getJson('/api/pricing/quote?type=sale&price=60000')->assertJsonPath('credits', 0);
    }

    public function test_credit_routes_require_login(): void
    {
        $this->app['auth']->forgetGuards();

        $this->getJson('/api/pricing')->assertUnauthorized();
        $this->getJson('/api/my/credits')->assertUnauthorized();
        $this->postJson('/api/products/1/renew')->assertUnauthorized();
    }

    public function test_the_ledger_balance_always_matches_the_user_balance(): void
    {
        $this->postJson('/api/products', $this->sale(100));
        $id = $this->postJson('/api/products', $this->sale(100))->json('data.id');
        $this->patchJson("/api/products/{$id}", ['price' => 30000]);
        $this->postJson("/api/products/{$id}/renew");

        $sum = (int) CreditTransaction::where('user_id', $this->user->id)->sum('amount');
        $this->assertSame($sum, $this->user->fresh()->credits);
        $this->assertSame($sum, (int) CreditTransaction::where('user_id', $this->user->id)->latest('id')->value('balance_after'));
    }

    public function test_only_the_owner_sees_the_renew_cost(): void
    {
        $mine = Product::factory()->for($this->user, 'owner')->create(['price' => 3000]);

        $this->getJson("/api/products/{$mine->id}")->assertJsonPath('data.renew_cost', 4);
        $this->getJson('/api/my/products')->assertJsonPath('data.0.renew_cost', 4);

        Sanctum::actingAs(User::factory()->create());
        $res = $this->getJson("/api/products/{$mine->id}")->assertOk();
        $this->assertArrayNotHasKey('renew_cost', $res->json('data'));
        $this->assertArrayNotHasKey('renew_cost', $this->getJson('/api/products')->json('data.0'));
    }
}
