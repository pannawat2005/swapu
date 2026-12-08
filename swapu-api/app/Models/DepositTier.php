<?php

// ============================================================================
// ไฟล์: swapu-api/app/Models/DepositTier.php
// หน้าที่: Model ตาราง deposit_tiers = ช่วงเงินมัดจำ (% ของมูลค่าสินค้า) ตามขั้นมูลค่า ของให้เช่า
//         เช่น มูลค่าตั้งแต่ 5,000 บาท มัดจำ 30-100% แอดมินแก้ที่ /admin/pricing
// ============================================================================

namespace App\Models; // ที่อยู่ของคลาส

use Illuminate\Database\Eloquent\Model; // คลาสแม่ของ Model

class DepositTier extends Model
{
    protected $fillable = ['min_value', 'min_percent', 'max_percent']; // มูลค่าตั้งแต่, มัดจำต่ำสุด %, มัดจำสูงสุด %
}
