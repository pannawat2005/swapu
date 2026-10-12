<?php

namespace App\Support;

use Illuminate\Support\Str;

class StudentEmail
{
    /**
     * นักศึกษาคนเดียวกันอาจใช้ s…@kmutnb.ac.th หรือ s…@email.kmutnb.ac.th
     * เก็บเป็นโดเมน email.kmutnb.ac.th เสมอ เพื่อไม่ให้เกิดสองบัญชี
     * (ส่ง OTP ไปที่อีเมลที่ผู้ใช้กรอกจริง)
     */
    public static function canonical(string $email): string
    {
        return Str::endsWith($email, '@kmutnb.ac.th')
            ? Str::beforeLast($email, '@') . '@email.kmutnb.ac.th'
            : $email;
    }

    /** ตัวพิมพ์เล็ก ตัดช่องว่าง และแปลงเป็นรูปแบบที่เก็บในระบบ */
    public static function normalize(string $email): string
    {
        return self::canonical(Str::lower(trim($email)));
    }
}
