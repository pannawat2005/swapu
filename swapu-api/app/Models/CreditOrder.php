<?php

// ============================================================================
// ไฟล์: swapu-api/app/Models/CreditOrder.php
// หน้าที่: Model ตาราง credit_orders = ออเดอร์ซื้อเครดิต (แพ็กเกจ, ยอดเงิน, สลิป, สถานะ, แอดมินที่ตรวจ)
//         หน้าเว็บ: /credits, /credits/orders/:id, /admin/orders
// ============================================================================

namespace App\Models; // ที่อยู่ของคลาส

use Illuminate\Database\Eloquent\Model; // คลาสแม่ของ Model
use Illuminate\Database\Eloquent\Relations\BelongsTo; // ความสัมพันธ์แบบเป็นของ

class CreditOrder extends Model
{
    public const PENDING = 'pending'; // รอชำระ/รอตรวจสลิป
    public const APPROVED = 'approved'; // อนุมัติแล้ว (ได้เครดิต)
    public const REJECTED = 'rejected'; // ไม่ผ่าน
    public const CANCELLED = 'cancelled'; // ผู้ใช้ยกเลิก

    protected $guarded = []; // อนุญาตให้กรอกทุกช่อง

    // แปลงชนิดข้อมูล
    protected function casts(): array
    {
        return ['reviewed_at' => 'datetime']; // เวลาที่แอดมินตรวจ -> วันเวลา
    }

    // ผู้ซื้อ
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    // แอดมินที่ตรวจ
    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }
}
