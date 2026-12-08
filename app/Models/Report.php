<?php

// ============================================================================
// ไฟล์: swapu-api/app/Models/Report.php
// หน้าที่: Model ตาราง reports = รายงานปัญหา (ประกาศ / ผู้ใช้ / แชท) ที่ผู้ใช้ส่งให้แอดมินตรวจ
//         หน้าเว็บ: ปุ่มรายงาน และหน้าแอดมิน /admin/reports
// ============================================================================

namespace App\Models; // ที่อยู่ของคลาส

use App\Enums\ReportReason; // enum เหตุผล
use App\Enums\ReportStatus; // enum สถานะ
use Illuminate\Database\Eloquent\Factories\HasFactory; // ใช้สร้างข้อมูลทดสอบ
use Illuminate\Database\Eloquent\Model; // คลาสแม่ของ Model
use Illuminate\Database\Eloquent\Relations\BelongsTo; // ความสัมพันธ์แบบเป็นของ

class Report extends Model
{
    use HasFactory; // เปิดใช้ factory

    protected $guarded = []; // อนุญาตให้กรอกทุกช่อง

    // แปลงชนิดข้อมูล
    protected function casts(): array
    {
        return [
            'reason' => ReportReason::class, // เหตุผล -> enum
            'status' => ReportStatus::class, // สถานะ -> enum
            'handled_at' => 'datetime', // เวลาที่ปิดเรื่อง -> วันเวลา
        ];
    }

    // ผู้รายงาน
    public function reporter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reporter_id');
    }

    // แอดมินที่ปิดเรื่อง
    public function handler(): BelongsTo
    {
        return $this->belongsTo(User::class, 'handled_by');
    }
}
