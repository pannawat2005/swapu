<?php

// ============================================================================
// ไฟล์: swapu-api/app/Providers/AppServiceProvider.php
// หน้าที่: ตั้งค่าเริ่มต้นของแอปตอนบูต (ลงทะเบียน service ต่างๆ)
// ============================================================================

namespace App\Providers; // ที่อยู่ของคลาส

use Illuminate\Support\ServiceProvider; // คลาสแม่

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // ตัวเดียวต่อคำขอ: โหลดตารางอัตราเครดิตครั้งเดียว (หน้ารายการประกาศคำนวณค่าต่ออายุหลายชิ้น ไม่ต้อง query ซ้ำ)
        $this->app->singleton(\App\Services\CreditService::class);
        $this->app->singleton(\App\Services\DepositRules::class); // ตารางช่วงมัดจำ โหลดครั้งเดียวต่อคำขอ
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        //
    }
}
