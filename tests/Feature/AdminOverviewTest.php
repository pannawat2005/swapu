<?php

namespace Tests\Feature;

use App\Enums\ProductStatus;
use App\Enums\RentalStatus;
use App\Models\CreditOrder;
use App\Models\CreditPackage;
use App\Models\Product;
use App\Models\Rental;
use App\Models\User;
use App\Services\RentalService;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminOverviewTest extends TestCase
{
    use RefreshDatabase;

    private function overview(): array
    {
        Sanctum::actingAs(User::factory()->admin()->create());

        return $this->getJson('/api/admin/stats')->assertOk()->json('overview');
    }

    private function order(array $attrs): CreditOrder
    {
        $package = CreditPackage::first();

        return CreditOrder::create($attrs + [
            'user_id' => User::factory()->create()->id, 'package_id' => $package->id, 'package_name' => $package->name,
            'credits' => $package->credits, 'amount' => $package->price,
            'reference' => 'SW' . random_int(100000, 999999), 'status' => CreditOrder::APPROVED,
        ]);
    }

    public function test_product_kpi_counts_only_live_available_listings(): void
    {
        $owner = User::factory()->create();
        Product::factory()->count(2)->for($owner, 'owner')->create();                                   // เปิดอยู่
        Product::factory()->for($owner, 'owner')->expired()->create();                                  // หมดอายุ ไม่นับ
        Product::factory()->status(ProductStatus::Closed)->for($owner, 'owner')->create();             // ปิดแล้ว ไม่นับ

        $kpi = $this->overview()['kpi'];

        $this->assertSame(2, $kpi['products']['value']);
        $this->assertSame(4, $kpi['products']['new_7d']);                                               // ลงใหม่ 7 วัน นับทุกชิ้น
        $this->assertSame(2, $kpi['users']['value']);                                                   // เจ้าของ + แอดมินที่เรียกดู
    }

    public function test_rental_kpi_counts_unfinished_rentals(): void
    {
        Rental::factory()->status(RentalStatus::Pending)->create();
        Rental::factory()->status(RentalStatus::Approved)->create();
        Rental::factory()->status(RentalStatus::PickedUp)->create();
        Rental::factory()->status(RentalStatus::Returned)->create();                                    // จบแล้ว ไม่นับ
        Rental::factory()->status(RentalStatus::Rejected)->create();                                    // ไม่นับ

        $kpi = $this->overview()['kpi']['rentals'];

        $this->assertSame(3, $kpi['value']);
        $this->assertSame(5, $kpi['new_7d']);
    }

    public function test_revenue_is_this_months_approved_orders_and_last_7_days(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-10-15 12:00', RentalService::TIMEZONE));

        $this->order(['amount' => 100, 'reviewed_at' => now()]);
        $this->order(['amount' => 50, 'reviewed_at' => now()->subDays(10)]);                            // เดือนนี้ แต่เกิน 7 วัน
        $this->order(['amount' => 999, 'status' => CreditOrder::PENDING, 'reviewed_at' => null]);     // ยังไม่อนุมัติ ไม่นับ
        $this->order(['amount' => 777, 'reviewed_at' => now()->subDays(20)]);                           // เดือนก่อน ไม่นับ

        $revenue = $this->overview()['kpi']['revenue'];
        Carbon::setTestNow();

        $this->assertSame(150, $revenue['value']);
        $this->assertSame(100, $revenue['new_7d']);
    }

    public function test_series_has_30_zero_filled_days_in_bangkok_time(): void
    {
        $owner = User::factory()->create();
        Product::factory()->for($owner, 'owner')->create();
        $series = $this->overview()['series'];

        $this->assertCount(30, $series);
        $this->assertSame(Carbon::now(RentalService::TIMEZONE)->toDateString(), $series[29]['date']);
        $this->assertSame(Carbon::now(RentalService::TIMEZONE)->subDays(29)->toDateString(), $series[0]['date']);
        $this->assertSame(0, $series[0]['users']);                                  // วันเก่าสุดไม่มีใครสมัคร
        $this->assertSame(2, $series[29]['users']);                                 // เจ้าของ + แอดมินที่สร้างไว้ตอนเรียก
        $this->assertSame(1, $series[29]['products']);
    }

    public function test_a_user_created_late_evening_utc_counts_on_the_next_bangkok_day(): void
    {
        // 20:00 UTC = 03:00 วันถัดไปเวลาไทย
        $moment = Carbon::now('UTC')->subDays(3)->setTime(20, 0);
        $user = User::factory()->create();
        User::whereKey($user->id)->update(['created_at' => $moment]);
        $expected = $moment->copy()->setTimezone(RentalService::TIMEZONE)->toDateString();

        $day = collect($this->overview()['series'])->firstWhere('date', $expected);

        $this->assertSame(1, $day['users']);
        $this->assertNotSame($moment->toDateString(), $expected);
    }

    public function test_recent_products_are_the_latest_five(): void
    {
        $owner = User::factory()->create(['name' => 'คุณเอ']);
        foreach (range(1, 6) as $i) {
            Product::factory()->for($owner, 'owner')->create(['title' => "ชิ้นที่ {$i}"]);
        }

        $recent = $this->overview()['recent_products'];

        $this->assertCount(5, $recent);
        $this->assertSame('ชิ้นที่ 6', $recent[0]['title']);
        $this->assertSame('คุณเอ', $recent[0]['owner']);
    }
}
