<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// แจ้งเตือนอัตโนมัติวันละครั้ง (เวลาไทย) ตอนขึ้นเซิร์ฟเวอร์จริงต้องตั้ง cron เรียก `php artisan schedule:run` ทุกนาที
Schedule::command('swapu:send-reminders')->dailyAt('09:00')->timezone('Asia/Bangkok');
