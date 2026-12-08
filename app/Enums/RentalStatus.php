<?php

// ============================================================================
// ไฟล์: swapu-api/app/Enums/RentalStatus.php
// หน้าที่: สถานะของรายการเช่า (เก็บใน rentals.status)
//         ลำดับปกติ: pending -> approved -> picked_up -> returned (ยกเลิก/ปฏิเสธได้ก่อนรับของ)
// ============================================================================

namespace App\Enums; // ที่อยู่ของคลาส

// สถานะการเช่า
enum RentalStatus: string
{
    case Pending = 'pending';       // รอเจ้าของตอบรับ
    case Approved = 'approved';     // เจ้าของรับแล้ว (กันวันในปฏิทิน)
    case PickedUp = 'picked_up';    // ผู้เช่ารับของไปแล้ว
    case Returned = 'returned';     // คืนของแล้ว (จบรายการ)
    case Rejected = 'rejected';     // เจ้าของปฏิเสธ
    case Cancelled = 'cancelled';   // ยกเลิก

    /** สถานะที่ "กันวัน" ในปฏิทิน */
    public static function occupying(): array
    {
        return [self::Approved, self::PickedUp]; // รับแล้ว + กำลังเช่า
    }

    /** สถานะที่ยังไม่จบ */
    public static function active(): array
    {
        return [self::Pending, self::Approved, self::PickedUp]; // รอ + รับแล้ว + กำลังเช่า
    }
}
