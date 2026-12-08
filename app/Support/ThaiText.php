<?php

// ============================================================================
// ไฟล์: swapu-api/app/Support/ThaiText.php
// หน้าที่: จัดข้อความภาษาไทยในอีเมล OTP ให้ตัดบรรทัดระหว่างคำ (ไม่ตัดกลางคำบนมือถือ)
//         และแสดงอีเมลแบบที่แอปอีเมลไม่แปลงเป็นลิงก์
// ใช้ที่: app/Mail/OtpCodeMail.php และเทมเพลตอีเมล
// ============================================================================

namespace App\Support; // ที่อยู่ของคลาส

use Illuminate\Support\HtmlString; // ข้อความ HTML ที่ Blade ไม่ escape ซ้ำ
use IntlBreakIterator; // ตัวตัดคำของ ICU (ส่วนขยาย intl)

/**
 * เตรียมข้อความภาษาไทยสำหรับอีเมล HTML
 * ภาษาไทยไม่มีช่องว่างระหว่างคำ โปรแกรมอีเมลบนมือถือจึงมักตัดบรรทัดกลางคำ
 * จึงแทรก zero-width space (&#8203;) ตรงรอยต่อคำ (ใช้ตัวตัดคำของ ICU) ให้ตัดบรรทัดได้เฉพาะระหว่างคำ
 * และใช้คู่กับ CSS word-break: keep-all
 */
class ThaiText
{
    private const ZWSP = '&#8203;'; // ช่องว่างความกว้างศูนย์ (จุดที่ตัดบรรทัดได้)

    private const NBSP = "\u{00A0}"; // ช่องว่างที่ห้ามตัดบรรทัด

    /**
     * escape HTML แล้วแทรก &#8203; ระหว่างคำไทย คืน HtmlString ให้ Blade พิมพ์ด้วย {{ }} ได้ตรงๆ
     * ช่องว่างที่ห้ามตัดบรรทัดให้ใส่เป็น NBSP (U+00A0) มาในข้อความ จะออกมาเป็น &nbsp;
     */
    public static function wrap(string $text): HtmlString
    {
        $html = ''; // ผลลัพธ์
        // ทีละคำ
        foreach (self::words($text) as $i => $word) {
            // คำก่อนลงท้ายไทย และคำนี้ขึ้นต้นไทย: แทรกจุดตัดบรรทัด
            if ($i > 0 && self::endsThai($html) && self::startsThai($word)) {
                $html .= self::ZWSP;
            }
            $html .= e($word); // ต่อคำ (escape HTML)
        }

        return new HtmlString(str_replace(self::NBSP, '&nbsp;', $html)); // แปลง NBSP เป็น &nbsp;
    }

    /** ตัดข้อความเป็นคำด้วย ICU (ไม่มี intl ก็คืนทั้งก้อน: แสดงผลได้ แค่ไม่มีจุดตัดคำ) */
    public static function words(string $text): array
    {
        // ข้อความว่าง หรือไม่มีส่วนขยาย intl
        if ($text === '' || ! class_exists(IntlBreakIterator::class)) {
            return [$text];
        }

        $it = IntlBreakIterator::createWordInstance('th'); // ตัวตัดคำภาษาไทย
        $it->setText($text);

        $words = []; // รายการคำ
        $prev = 0; // ตำแหน่งก่อนหน้า
        // ไล่ทีละรอยต่อคำ
        foreach ($it as $boundary) {
            if ($boundary > $prev) {
                $words[] = substr($text, $prev, $boundary - $prev); // ตัดคำออกมา
            }
            $prev = $boundary;
        }

        return $words;
    }

    /** อีเมลแบบที่ iOS/Gmail ไม่แปลงเป็นลิงก์: แทรก &#8203; หน้า @ และหน้าจุดของโดเมน */
    public static function unlinkedEmail(string $email): HtmlString
    {
        [$local, $domain] = array_pad(explode('@', $email, 2), 2, ''); // แยกชื่อกับโดเมน
        $html = e($local).($domain !== '' ? self::ZWSP.'@'.str_replace('.', self::ZWSP.'.', e($domain)) : ''); // แทรก ZWSP

        return new HtmlString($html);
    }

    // ขึ้นต้นด้วยอักษรไทยไหม
    private static function startsThai(string $s): bool
    {
        return (bool) preg_match('/^\p{Thai}/u', $s);
    }

    // ตัวอักษรสุดท้ายของ HTML ที่สร้างแล้ว (escape แล้วตัวไทยยังเป็นตัวไทย)
    private static function endsThai(string $s): bool
    {
        return (bool) preg_match('/\p{Thai}$/u', $s);
    }
}
