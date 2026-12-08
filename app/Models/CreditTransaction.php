<?php

// ============================================================================
// ไฟล์: swapu-api/app/Models/CreditTransaction.php
// หน้าที่: Model ตาราง credit_transactions = ประวัติเครดิต (ได้/ใช้ ทีละรายการ พร้อมยอดคงเหลือหลังรายการ)
//         แสดงในหน้า /credits ส่วน "ประวัติเครดิต"
// ============================================================================

namespace App\Models; // ที่อยู่ของคลาส

use Illuminate\Database\Eloquent\Model; // คลาสแม่ของ Model
use Illuminate\Database\Eloquent\Relations\BelongsTo; // ความสัมพันธ์แบบเป็นของ

class CreditTransaction extends Model
{
    protected $guarded = []; // อนุญาตให้กรอกทุกช่อง (สร้างจาก CreditService เท่านั้น)

    // รายการเป็นของผู้ใช้คนหนึ่ง
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    // สินค้าที่เกี่ยวข้อง (รวมที่ถูกลบแล้ว เพื่อยังแสดงชื่อได้)
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class)->withTrashed();
    }
}
