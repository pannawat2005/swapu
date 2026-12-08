<?php

// ============================================================================
// ไฟล์: swapu-api/app/Enums/ProductStatus.php
// หน้าที่: สถานะของประกาศ (เก็บใน products.status)
// ============================================================================

namespace App\Enums; // ที่อยู่ของคลาส

// สถานะประกาศ
enum ProductStatus: string
{
    case Available = 'available'; // ว่าง
    case Pending = 'pending';     // กำลังทำรายการ
    case Closed = 'closed';       // ขายแล้ว / ปล่อยเช่าแล้ว
}
