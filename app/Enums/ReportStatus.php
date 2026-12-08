<?php

// ============================================================================
// ไฟล์: swapu-api/app/Enums/ReportStatus.php
// หน้าที่: สถานะของรายงาน (เก็บใน reports.status)
// ============================================================================

namespace App\Enums; // ที่อยู่ของคลาส

// สถานะรายงาน
enum ReportStatus: string
{
    case Open = 'open';           // รอตรวจสอบ
    case Resolved = 'resolved';   // ดำเนินการแล้ว
    case Dismissed = 'dismissed'; // ไม่พบความผิด
}
