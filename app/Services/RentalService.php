<?php

// ============================================================================
// ไฟล์: swapu-api/app/Services/RentalService.php
// หน้าที่: ตัวช่วยเรื่องการเช่า — วันนี้ตามเวลาไทย, คำนวณค่าเช่า (quote), หาว่าช่วงวันทับกับที่ถูกจองไหม
// ใช้ที่: RentalController, RentalDatesRequest
// ============================================================================

namespace App\Services; // ที่อยู่ของคลาส

use App\Enums\RentalStatus; // enum สถานะการเช่า
use App\Models\Product; // Model สินค้า
use App\Models\Rental; // Model การเช่า
use Carbon\Carbon; // ไลบรารีวันเวลา
use Illuminate\Database\Eloquent\Builder; // ตัวสร้าง query

class RentalService
{
    public const MAX_DAYS = 30; // เช่าได้สูงสุด 30 วันต่อครั้ง
    public const TIMEZONE = 'Asia/Bangkok'; // เขตเวลาไทย

    /** วันนี้ตามเวลาไทย (Y-m-d) ไม่ผูกกับ timezone ของแอป (UTC) */
    public static function today(): string
    {
        return Carbon::now(self::TIMEZONE)->toDateString();
    }

    /**
     * @return array{days:int, price_per_day:int, rent_total:int, deposit:int, total_amount:int}
     */
    public function quote(Product $product, string $start, string $end): array
    {
        $days = (int) round(abs(Carbon::parse($start)->diffInDays(Carbon::parse($end)))) + 1; // จำนวนวัน (นับทั้งวันแรกและวันสุดท้าย)
        $perDay = (int) $product->rent_price_per_day; // ค่าเช่าต่อวัน
        $rentTotal = $days * $perDay; // ค่าเช่ารวม
        $deposit = (int) $product->deposit; // มัดจำ

        return [
            'days' => $days,
            'price_per_day' => $perDay,
            'rent_total' => $rentTotal,
            'deposit' => $deposit,
            'total_amount' => $rentTotal + $deposit, // ยอดรวม = ค่าเช่า + มัดจำ
        ];
    }

    /** วันที่ถูก "กัน" แล้ว (รายการที่เจ้าของรับแล้วหรือรับของไปแล้ว) ที่ทับช่วงนี้ */
    public function overlapping(Product $product, string $start, string $end, ?int $exceptId = null): Builder
    {
        return Rental::query()
            ->where('product_id', $product->id) // สินค้าชิ้นนี้
            ->whereIn('status', array_map(fn ($s) => $s->value, RentalStatus::occupying())) // สถานะที่กันวัน
            ->where('start_date', '<=', $end) // เริ่มก่อนช่วงนี้จบ
            ->where('end_date', '>=', $start) // จบหลังช่วงนี้เริ่ม (= ทับกัน)
            ->when($exceptId, fn ($q) => $q->where('id', '!=', $exceptId)); // ยกเว้นรายการนี้เอง
    }

    // ช่วงนี้ว่างไหม
    public function isFree(Product $product, string $start, string $end): bool
    {
        return ! $this->overlapping($product, $start, $end)->exists();
    }

    /** 'Y-m-d' -> '3 ธ.ค. 69' (ใช้ในข้อความระบบของแชท) */
    public static function thaiDate(string $ymd): string
    {
        $months = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']; // ชื่อเดือนแบบย่อ
        [$y, $m, $d] = array_map('intval', explode('-', $ymd)); // แยก ปี เดือน วัน

        return $d . ' ' . $months[$m - 1] . ' ' . substr((string) ($y + 543), -2); // ปี พ.ศ. 2 หลัก
    }

    /** ช่วงวันเช่าแบบอ่านง่าย: '3–5 ธ.ค. 69' หรือ '30 พ.ย. 69 – 2 ธ.ค. 69' */
    public static function thaiRange(Rental $rental): string
    {
        $start = self::thaiDate($rental->start_date->toDateString()); // วันเริ่ม
        $end = self::thaiDate($rental->end_date->toDateString()); // วันคืน

        return $start === $end ? $start : "{$start} – {$end}"; // เช่าวันเดียวแสดงวันเดียว
    }
}
