<?php

namespace App\Services;

use App\Enums\RentalStatus;
use App\Models\Product;
use App\Models\Rental;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;

class RentalService
{
    public const MAX_DAYS = 30;
    public const TIMEZONE = 'Asia/Bangkok';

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
        $days = (int) round(abs(Carbon::parse($start)->diffInDays(Carbon::parse($end)))) + 1;
        $perDay = (int) $product->rent_price_per_day;
        $rentTotal = $days * $perDay;
        $deposit = (int) $product->deposit;

        return [
            'days' => $days,
            'price_per_day' => $perDay,
            'rent_total' => $rentTotal,
            'deposit' => $deposit,
            'total_amount' => $rentTotal + $deposit,
        ];
    }

    /** วันที่ถูก "กัน" แล้ว (รายการที่เจ้าของรับแล้วหรือรับของไปแล้ว) ที่ทับช่วงนี้ */
    public function overlapping(Product $product, string $start, string $end, ?int $exceptId = null): Builder
    {
        return Rental::query()
            ->where('product_id', $product->id)
            ->whereIn('status', array_map(fn ($s) => $s->value, RentalStatus::occupying()))
            ->where('start_date', '<=', $end)
            ->where('end_date', '>=', $start)
            ->when($exceptId, fn ($q) => $q->where('id', '!=', $exceptId));
    }

    public function isFree(Product $product, string $start, string $end): bool
    {
        return ! $this->overlapping($product, $start, $end)->exists();
    }
}
