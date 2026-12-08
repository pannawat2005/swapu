<?php

// ============================================================================
// ไฟล์: swapu-api/routes/console.php
// หน้าที่: คำสั่ง artisan แบบสั้น และ "ตารางเวลา" งานอัตโนมัติ (scheduler)
// ============================================================================

use Illuminate\Foundation\Inspiring; // คำคมตัวอย่างของ Laravel
use Illuminate\Support\Facades\Artisan; // ตัวสร้างคำสั่ง artisan
use Illuminate\Support\Facades\Schedule; // ตัวตั้งเวลา

// คำสั่งตัวอย่าง: php artisan inspire
Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote()); // พิมพ์คำคม
})->purpose('Display an inspiring quote');

// แจ้งเตือนอัตโนมัติวันละครั้ง (เวลาไทย) ตอนขึ้นเซิร์ฟเวอร์จริงต้องตั้ง cron เรียก `php artisan schedule:run` ทุกนาที
Schedule::command('swapu:send-reminders')->dailyAt('09:00')->timezone('Asia/Bangkok');
