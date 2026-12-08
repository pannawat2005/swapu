<?php

// ============================================================================
// ไฟล์: swapu-api/app/Enums/ProductType.php
// หน้าที่: ประเภทของประกาศ ขาย หรือ ให้เช่า (เก็บใน products.type)
// ============================================================================

namespace App\Enums; // ที่อยู่ของคลาส

// ประเภทประกาศ
enum ProductType: string
{
    case Sale = 'sale'; // ขาย (ใช้ช่อง price)
    case Rent = 'rent'; // ให้เช่า (ใช้ช่อง rent_price_per_day + deposit)
}
