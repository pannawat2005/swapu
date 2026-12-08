<?php

// ============================================================================
// ไฟล์: swapu-api/app/Services/DepositRules.php
// หน้าที่: คำนวณช่วงเงินมัดจำที่อนุญาตของของให้เช่า จากมูลค่าสินค้า + ตาราง deposit_tiers
// ใช้ที่: ProductRequest (ตรวจตอนลง/แก้ประกาศ), PricingController (ส่งตารางให้หน้าเว็บ), Admin\DepositTierController
// ============================================================================

namespace App\Services; // ที่อยู่ของคลาส

use App\Models\DepositTier; // Model ตารางช่วงมัดจำ
use Illuminate\Support\Collection; // คอลเลกชัน

class DepositRules
{
    private ?Collection $tiers = null; // ตารางที่โหลดแล้ว (โหลดครั้งเดียวต่อคำขอ)

    // ตารางเรียงจากมูลค่าสูงไปต่ำ
    public function tiers(): Collection
    {
        return $this->tiers ??= DepositTier::orderByDesc('min_value')->get();
    }

    /** แอดมินแก้ตารางแล้ว ให้โหลดใหม่ */
    public function forget(): void
    {
        $this->tiers = null;
    }

    /**
     * มัดจำต่ำสุด/สูงสุด (บาท) ของสินค้ามูลค่านี้ ปัดต่ำสุดขึ้น สูงสุดลง เป็นจำนวนเต็ม
     * ไม่มีตาราง = ไม่จำกัด (0 ถึงมูลค่า)
     *
     * @return array{min:int, max:int, min_percent:int, max_percent:int}
     */
    public function rangeFor(int $value): array
    {
        $tier = $this->tiers()->first(fn (DepositTier $t) => $t->min_value <= $value); // แถวแรกที่มูลค่าถึงเกณฑ์
        $minPercent = $tier?->min_percent ?? 0;
        $maxPercent = $tier?->max_percent ?? 100;

        return [
            'min' => (int) ceil($value * $minPercent / 100),
            'max' => (int) floor($value * $maxPercent / 100),
            'min_percent' => $minPercent,
            'max_percent' => $maxPercent,
        ];
    }
}
