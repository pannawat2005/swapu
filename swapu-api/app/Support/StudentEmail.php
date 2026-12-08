<?php

// ============================================================================
// ไฟล์: swapu-api/app/Support/StudentEmail.php
// หน้าที่: ทำอีเมลนักศึกษาให้อยู่รูปแบบเดียวกัน (ตัวเล็ก, โดเมน @email.kmutnb.ac.th) กันคนเดียวมีสองบัญชี
// ใช้ที่: AuthController และคำสั่ง artisan ที่รับอีเมล
// ============================================================================

namespace App\Support; // ที่อยู่ของคลาส

use Illuminate\Support\Str; // ตัวช่วยจัดการข้อความ

class StudentEmail
{
    /**
     * นักศึกษาคนเดียวกันอาจใช้ s…@kmutnb.ac.th หรือ s…@email.kmutnb.ac.th
     * เก็บเป็นโดเมน email.kmutnb.ac.th เสมอ เพื่อไม่ให้เกิดสองบัญชี
     * (ส่ง OTP ไปที่อีเมลที่ผู้ใช้กรอกจริง)
     */
    public static function canonical(string $email): string
    {
        return Str::endsWith($email, '@kmutnb.ac.th') // ลงท้าย @kmutnb.ac.th ไหม
            ? Str::beforeLast($email, '@') . '@email.kmutnb.ac.th' // ใช่: เปลี่ยนเป็น @email.kmutnb.ac.th
            : $email; // ไม่ใช่: ใช้ตามเดิม
    }

    private const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // ตัวอักษรของรหัสสุ่ม (ไม่มี 0 O 1 I ที่สับสนกัน)

    /**
     * ชื่อเริ่มต้นจากรหัสนักศึกษา: 's6806021410370' -> 'นักศึกษา ปี 68 · K7Q2'
     * ใช้แค่ปีที่เข้า (คนปีเดียวกันมีเป็นพัน ระบุตัวไม่ได้) + รหัสสุ่ม 4 ตัวไว้แยกคนในแชท
     * ไม่ใช้ส่วนอื่นของรหัสนักศึกษาเลย เพราะเลขที่เหลือประกอบกลับเป็นอีเมลจริงได้
     * ไม่ใช่รหัสนักศึกษา (ข้อความอื่น) คืนตามเดิม
     */
    public static function defaultNameFromId(string $id): string
    {
        if (! preg_match('/^s(\d{2})\d{11}$/i', $id, $m)) {
            return $id;
        }

        $code = '';
        for ($i = 0; $i < 4; $i++) {
            $code .= self::CODE_CHARS[random_int(0, strlen(self::CODE_CHARS) - 1)]; // สุ่มทีละตัว
        }

        return "นักศึกษา ปี {$m[1]} · {$code}";
    }

    /** ชื่อที่แสดงตอนสมัครครั้งแรก: อีเมลนักศึกษาใช้ "นักศึกษา ปี 68 · K7Q2" (ไม่ใช้รหัสนักศึกษา เพราะคนอื่นเห็นชื่อนี้) */
    public static function defaultName(string $email): string
    {
        return self::defaultNameFromId(Str::before($email, '@'));
    }

    /** ชื่อนี้มีรหัสนักศึกษาเต็ม (ตัวเลข 13 หลักติดกัน) อยู่ไหม ใช้กันไม่ให้ตั้งชื่อที่แสดงเป็นรหัสเต็ม */
    public static function containsFullId(string $name): bool
    {
        return (bool) preg_match('/\d{13}/', $name);
    }

    /** ตัวพิมพ์เล็ก ตัดช่องว่าง และแปลงเป็นรูปแบบที่เก็บในระบบ */
    public static function normalize(string $email): string
    {
        return self::canonical(Str::lower(trim($email)));
    }
}
