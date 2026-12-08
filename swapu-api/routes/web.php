<?php

// ============================================================================
// ไฟล์: swapu-api/routes/web.php
// หน้าที่: เส้นทางแบบหน้าเว็บของ Laravel (ไม่ได้ใช้งานจริง หน้าเว็บจริงอยู่ที่ swapu-web)
//         API ทั้งหมดอยู่ที่ routes/api.php
// ============================================================================

use Illuminate\Support\Facades\Route; // ตัวกำหนดเส้นทาง

// เปิด http://localhost:8000/ แล้วแสดงหน้า welcome ของ Laravel
Route::get('/', function () {
    return view('welcome'); // แสดงไฟล์ resources/views/welcome.blade.php
});
