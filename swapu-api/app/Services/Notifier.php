<?php

// ============================================================================
// ไฟล์: swapu-api/app/Services/Notifier.php
// หน้าที่: ตัวสร้างการแจ้งเตือนในเว็บ (กระดิ่ง) — ทุกที่ที่จะแจ้งเตือนต้องเรียก Notifier::send
//         ไม่โยน error เด็ดขาด (แจ้งเตือนพลาดต้องไม่ทำให้งานหลักพัง)
// ใช้ที่: RentalController, ConversationController, Admin\CreditOrderController, คำสั่ง swapu:send-reminders ฯลฯ
// ============================================================================

namespace App\Services; // ที่อยู่ของคลาส

use App\Models\User; // Model ผู้ใช้
use App\Models\UserNotification; // Model แจ้งเตือน
use Illuminate\Database\UniqueConstraintViolationException; // error ข้อมูลซ้ำ

class Notifier
{
    /**
     * สร้างแจ้งเตือนในเว็บให้ผู้ใช้ ไม่เคยทำให้งานหลักล้ม (เช่น อนุมัติออเดอร์ต้องสำเร็จแม้แจ้งเตือนพลาด)
     * ถ้าส่ง $dedupeKey จะสร้างได้ครั้งเดียวต่อผู้ใช้ (คืน null เมื่อเคยแจ้งแล้ว)
     */
    public function send(User|int $user, string $type, string $title, ?string $body = null, ?string $url = null, ?string $dedupeKey = null): ?UserNotification
    {
        $userId = $user instanceof User ? $user->id : $user; // รับได้ทั้ง User และ id

        try {
            // มี dedupe key และเคยแจ้งแล้ว: ไม่แจ้งซ้ำ
            if ($dedupeKey && UserNotification::where('user_id', $userId)->where('dedupe_key', $dedupeKey)->exists()) {
                return null;
            }

            // สร้างแจ้งเตือน
            return UserNotification::create([
                'user_id' => $userId, // ผู้รับ
                'type' => $type, // ชนิด
                'title' => $title, // หัวข้อ
                'body' => $body, // รายละเอียด
                'url' => $url, // ลิงก์ในเว็บเมื่อกด
                'dedupe_key' => $dedupeKey, // กันซ้ำ
            ]);
        } catch (UniqueConstraintViolationException) {
            return null; // ชนกันพร้อมกันสองคำขอ: ถือว่าแจ้งแล้ว
        } catch (\Throwable $e) {
            report($e); // error อื่น: บันทึก log

            return null;
        }
    }
}
