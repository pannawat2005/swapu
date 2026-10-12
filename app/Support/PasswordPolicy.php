<?php

namespace App\Support;

class PasswordPolicy
{
    public const MIN_LENGTH = 12;

    /**
     * รหัสผ่านที่สั้นกว่า 12 ตัวอักษรถือว่าอ่อน (เช่น "admin")
     * ใช้ได้เฉพาะเครื่องพัฒนา (APP_ENV=local) นอกนั้นระบบปฏิเสธทั้งตอนสร้างและตอนล็อกอิน
     */
    public static function isWeak(string $password): bool
    {
        return mb_strlen($password) < self::MIN_LENGTH;
    }

    public static function weakMessage(): string
    {
        return 'รหัสผ่านต้องยาวอย่างน้อย ' . self::MIN_LENGTH . ' ตัวอักษร (รหัสสั้นกว่านี้ใช้ได้เฉพาะเครื่องพัฒนา)';
    }
}
