<?php

// ============================================================================
// ไฟล์: swapu-api/app/Models/CreditTier.php
// หน้าที่: Model ตาราง credit_tiers = อัตราเครดิตต่อประกาศตามมูลค่าสินค้า
//         (เช่น มูลค่าตั้งแต่ 0 บาท ใช้ 1 เครดิต, ตั้งแต่ 1000 บาท ใช้ 3 เครดิต) แอดมินแก้ที่ /admin/pricing
// ============================================================================

namespace App\Models; // ที่อยู่ของคลาส

use Illuminate\Database\Eloquent\Model; // คลาสแม่ของ Model

class CreditTier extends Model
{
    protected $fillable = ['min_value', 'credits']; // ช่องที่กรอกได้: มูลค่าเริ่มต้น, เครดิตที่ใช้
}
