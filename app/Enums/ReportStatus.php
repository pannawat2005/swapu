<?php

namespace App\Enums;

enum ReportStatus: string
{
    case Open = 'open';           // รอตรวจสอบ
    case Resolved = 'resolved';   // ดำเนินการแล้ว
    case Dismissed = 'dismissed'; // ไม่พบความผิด
}
