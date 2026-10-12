<?php

return [
    // อนุญาตเฉพาะอีเมลนักศึกษา มจพ. s + เลข 13 หลัก ลงท้าย @kmutnb.ac.th หรือ @email.kmutnb.ac.th
    'student_email_pattern' => '/^s\d{13}@(email\.)?kmutnb\.ac\.th$/',

    // อีเมลส่วนตัวสำหรับทดสอบ (คั่นด้วย ,) ใช้ได้เฉพาะเมื่อ APP_ENV=local เท่านั้น
    // ตอนขึ้นใช้งานจริงค่านี้ไม่มีผล แม้จะยังตั้งไว้ใน .env
    'test_emails' => array_values(array_filter(array_map(
        fn ($e) => strtolower(trim($e)),
        explode(',', env('TEST_EMAILS', ''))
    ))),
];
