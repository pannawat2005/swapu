<?php

// ============================================================================
// ไฟล์: swapu-api/app/Services/InsufficientCredits.php
// หน้าที่: Exception "เครดิตไม่พอ" — โยนจาก CreditService แล้ว Controller แปลงเป็น HTTP 402 ให้หน้าเว็บ
// ============================================================================

namespace App\Services; // ที่อยู่ของคลาส

use RuntimeException; // คลาสแม่ของ exception

class InsufficientCredits extends RuntimeException
{
    // $required = เครดิตที่ต้องใช้, $balance = เครดิตที่มี
    public function __construct(public readonly int $required, public readonly int $balance)
    {
        parent::__construct("เครดิตไม่พอ ต้องใช้ {$required} เครดิต (คุณมี {$balance})"); // ข้อความ error ภาษาไทย
    }
}
