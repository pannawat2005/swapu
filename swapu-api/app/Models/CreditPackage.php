<?php

// ============================================================================
// ไฟล์: swapu-api/app/Models/CreditPackage.php
// หน้าที่: Model ตาราง credit_packages = แพ็กเกจเครดิตที่ขาย (ชื่อ, จำนวนเครดิต, ราคา) แอดมินจัดการที่ /admin/pricing
// ============================================================================

namespace App\Models; // ที่อยู่ของคลาส

use Illuminate\Database\Eloquent\Model; // คลาสแม่ของ Model

class CreditPackage extends Model
{
    protected $fillable = ['name', 'credits', 'price', 'is_active', 'sort']; // ชื่อ, เครดิต, ราคา, เปิดขายไหม, ลำดับ

    // แปลงชนิดข้อมูล
    protected function casts(): array
    {
        return ['is_active' => 'boolean']; // is_active เป็น true/false
    }
}
