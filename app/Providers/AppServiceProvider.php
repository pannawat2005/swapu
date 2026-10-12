<?php

namespace App\Providers;

use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // ตัวเดียวต่อคำขอ: โหลดตารางอัตราเครดิตครั้งเดียว (หน้ารายการประกาศคำนวณค่าต่ออายุหลายชิ้น ไม่ต้อง query ซ้ำ)
        $this->app->singleton(\App\Services\CreditService::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        //
    }
}
