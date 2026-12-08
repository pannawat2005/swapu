<?php

// ============================================================================
// ไฟล์: swapu-api/app/Enums/ReportReason.php
// หน้าที่: เหตุผลที่ผู้ใช้เลือกตอนกดรายงาน (เก็บใน reports.reason) พร้อมชื่อภาษาไทย
// ============================================================================

namespace App\Enums; // ที่อยู่ของคลาส

// เหตุผลการรายงาน
enum ReportReason: string
{
    case Fraud = 'fraud'; // ฉ้อโกง
    case Spam = 'spam'; // สแปม
    case Inappropriate = 'inappropriate'; // ไม่เหมาะสม
    case Misleading = 'misleading'; // ข้อมูลเท็จ
    case Other = 'other'; // อื่นๆ (ต้องกรอกรายละเอียด)

    // ชื่อภาษาไทยของแต่ละเหตุผล (แสดงในหน้าแอดมิน)
    public function label(): string
    {
        return match ($this) {
            self::Fraud => 'ฉ้อโกง / หลอกลวง',
            self::Spam => 'สแปม / โฆษณา',
            self::Inappropriate => 'เนื้อหาไม่เหมาะสม',
            self::Misleading => 'ข้อมูลไม่ตรงความจริง',
            self::Other => 'อื่นๆ',
        };
    }
}
