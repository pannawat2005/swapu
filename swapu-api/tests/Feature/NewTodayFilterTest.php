<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\User;
use App\Services\RentalService;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class NewTodayFilterTest extends TestCase
{
    use RefreshDatabase;

    public function test_new_today_returns_only_listings_posted_since_midnight_bangkok_time(): void
    {
        Sanctum::actingAs(User::factory()->create());
        $midnight = Carbon::now(RentalService::TIMEZONE)->startOfDay()->setTimezone(config('app.timezone'));   // DB เก็บตาม timezone ของแอป

        $today = Product::factory()->create(['title' => 'ลงวันนี้']);
        $justBefore = Product::factory()->create(['title' => 'ก่อนเที่ยงคืน']);
        $old = Product::factory()->create(['title' => 'เมื่อวานนี้']);
        Product::whereKey($today->id)->update(['created_at' => $midnight->copy()->addMinute()]);
        Product::whereKey($justBefore->id)->update(['created_at' => $midnight->copy()->subMinute()]);
        Product::whereKey($old->id)->update(['created_at' => $midnight->copy()->subDays(3)]);

        $titles = collect($this->getJson('/api/products?new_today=1')->assertOk()->json('data'))->pluck('title');

        $this->assertSame(['ลงวันนี้'], $titles->all());
        $this->assertCount(3, $this->getJson('/api/products')->json('data'));   // ไม่ส่ง new_today = เห็นทั้งหมด
    }

    public function test_new_today_rejects_garbage(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->getJson('/api/products?new_today=maybe')->assertUnprocessable();
    }
}
