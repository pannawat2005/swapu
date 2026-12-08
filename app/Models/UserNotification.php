<?php

// ============================================================================
// ไฟล์: swapu-api/app/Models/UserNotification.php
// หน้าที่: Model ตาราง user_notifications = การแจ้งเตือนในเว็บ (หน้า /notifications และกระดิ่งบนเมนู)
//         สร้างผ่าน App\Services\Notifier::send เท่านั้น
// ============================================================================

namespace App\Models; // ที่อยู่ของคลาส

use Illuminate\Database\Eloquent\Model; // คลาสแม่ของ Model
use Illuminate\Database\Eloquent\Relations\BelongsTo; // ความสัมพันธ์แบบเป็นของ

class UserNotification extends Model
{
    protected $guarded = []; // อนุญาตให้กรอกทุกช่อง

    // แปลงชนิดข้อมูล
    protected function casts(): array
    {
        return ['read_at' => 'datetime']; // เวลาที่อ่าน -> วันเวลา
    }

    // การแจ้งเตือนเป็นของผู้ใช้คนหนึ่ง
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
