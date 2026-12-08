<?php

return [
    // อนุญาตเฉพาะอีเมลนักศึกษา มจพ. s + เลข 13 หลัก ลงท้าย @kmutnb.ac.th หรือ @email.kmutnb.ac.th
    'student_email_pattern' => '/^s\d{13}@(email\.)?kmutnb\.ac\.th$/',

    // เครดิตลงประกาศ: ผู้สมัครใหม่ได้ฟรี และประกาศมีอายุกี่วัน (ต้องต่ออายุด้วยเครดิต)
    'welcome_credits' => (int) env('WELCOME_CREDITS', 30),
    'listing_days' => (int) env('LISTING_DAYS', 30),

    // บัญชีรับเงินค่าเครดิต (พร้อมเพย์): เบอร์มือถือ 10 หลัก หรือเลข 13 หลัก ใส่ใน .env ของคุณเอง
    'promptpay_id' => env('PROMPTPAY_ID'),
    'promptpay_name' => env('PROMPTPAY_NAME', 'SwapU'),

    // อีเมลส่วนตัวสำหรับทดสอบ (คั่นด้วย ,) ใช้ได้เฉพาะเมื่อ APP_ENV=local เท่านั้น
    // ตอนขึ้นใช้งานจริงค่านี้ไม่มีผล แม้จะยังตั้งไว้ใน .env
    'test_emails' => array_values(array_filter(array_map(
        fn ($e) => strtolower(trim($e)),
        explode(',', env('TEST_EMAILS', ''))
    ))),

    // หน้าเว็บ (React) ใช้ทำลิงก์ในอีเมล ค่าเดียวกับที่ config/cors.php ใช้
    'frontend_url' => env('FRONTEND_URL', 'http://localhost:5173'),
];
