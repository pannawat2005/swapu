<?php

// ============================================================================
// ไฟล์: swapu-api/app/Support/PasswordPolicy.php
// หน้าที่: กฎความยาวรหัสผ่านของแอดมิน (อย่างน้อย 12 ตัว ยกเว้นเครื่องพัฒนา APP_ENV=local)
// ใช้ที่: AuthController::adminLogin, คำสั่ง swapu:create-admin
// ============================================================================

namespace App\Support; // ที่อยู่ของคลาส

class PasswordPolicy
{
    public const MIN_LENGTH = 12; // ความยาวขั้นต่ำ

    /**
     * รหัสผ่านที่สั้นกว่า 12 ตัวอักษรถือว่าอ่อน (เช่น "admin")
     * ใช้ได้เฉพาะเครื่องพัฒนา (APP_ENV=local) นอกนั้นระบบปฏิเสธทั้งตอนสร้างและตอนล็อกอิน
     */
    public static function isWeak(string $password): bool
    {
        return mb_strlen($password) < self::MIN_LENGTH; // นับตัวอักษร (รองรับภาษาไทย)
    }

    // ข้อความแจ้งเมื่อรหัสผ่านอ่อน
    public static function weakMessage(): string
    {
        return 'รหัสผ่านต้องยาวอย่างน้อย ' . self::MIN_LENGTH . ' ตัวอักษร (รหัสสั้นกว่านี้ใช้ได้เฉพาะเครื่องพัฒนา)';
    }
}
