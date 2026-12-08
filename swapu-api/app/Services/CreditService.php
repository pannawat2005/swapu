<?php

namespace App\Services;

use App\Enums\ProductType;
use App\Models\CreditTier;
use App\Models\CreditTransaction;
use App\Models\Product;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class CreditService
{
    /**
     * เครดิตที่ต้องใช้ลงประกาศ ขึ้นกับ "มูลค่า" ของสินค้า: ชิ้นใหญ่/แพงใช้มากกว่า
     * สินค้าขาย = ราคาขาย / สินค้าเช่า = มูลค่าสินค้า (ของเก่าที่ยังไม่มีมูลค่า: เงินมัดจำ ถ้าไม่มีมัดจำใช้ค่าเช่า 10 วัน)
     */
    public function costFor(ProductType $type, ?int $price, ?int $rentPerDay, ?int $deposit, ?int $itemValue = null): int
    {
        $value = match (true) {
            $type === ProductType::Sale => (int) $price,
            (int) $itemValue > 0 => (int) $itemValue,
            (int) $deposit > 0 => (int) $deposit,
            default => (int) $rentPerDay * 10,
        };

        // ตารางอัตราเรียงจากมูลค่าสูงไปต่ำ เอาแถวแรกที่มูลค่าถึงเกณฑ์
        $tier = $this->tiers()->first(fn (CreditTier $t) => $t->min_value <= $value);

        return $tier?->credits ?? 1;
    }

    private ?Collection $tiers = null;

    private function tiers(): Collection
    {
        return $this->tiers ??= CreditTier::orderByDesc('min_value')->get();
    }

    /** แอดมินแก้ตารางอัตราแล้ว ให้โหลดใหม่ในคำขอเดียวกัน */
    public function forgetTiers(): void
    {
        $this->tiers = null;
    }

    public function costForProduct(Product $product): int
    {
        return $this->costFor($product->type, $product->price, $product->rent_price_per_day, $product->deposit, $product->item_value);
    }

    /** เพิ่มเครดิต (ซื้อแพ็กเกจ แอดมินแจก เครดิตต้อนรับ) ลงประวัติพร้อมยอดคงเหลือ */
    public function grant(User $user, int $amount, string $type, array $meta = []): CreditTransaction
    {
        return DB::transaction(function () use ($user, $amount, $type, $meta) {
            $locked = User::whereKey($user->id)->lockForUpdate()->firstOrFail();
            $balance = $locked->credits + $amount;
            $locked->forceFill(['credits' => $balance])->save();
            $user->forceFill(['credits' => $balance])->syncOriginalAttribute('credits');

            return $this->record($user, $amount, $balance, $type, $meta);
        });
    }

    /**
     * ใช้เครดิต: ล็อกแถวผู้ใช้กันกดสองครั้งพร้อมกันแล้วยอดติดลบ ถ้าไม่พอโยน InsufficientCredits
     * แอดมินลงประกาศฟรี (ไม่หักและไม่บันทึกประวัติ)
     */
    public function spend(User $user, int $amount, string $type, array $meta = []): ?CreditTransaction
    {
        if ($amount <= 0 || $user->isAdmin()) {
            return null;
        }

        return DB::transaction(function () use ($user, $amount, $type, $meta) {
            $locked = User::whereKey($user->id)->lockForUpdate()->firstOrFail();

            if ($locked->credits < $amount) {
                throw new InsufficientCredits($amount, $locked->credits);
            }

            $balance = $locked->credits - $amount;
            $locked->forceFill(['credits' => $balance])->save();
            $user->forceFill(['credits' => $balance])->syncOriginalAttribute('credits');

            return $this->record($user, -$amount, $balance, $type, $meta);
        });
    }

    public function grantWelcome(User $user): void
    {
        $welcome = (int) config('swapu.welcome_credits');
        if ($welcome > 0) {
            $this->grant($user, $welcome, 'welcome', ['note' => 'เครดิตต้อนรับ']);
        }
    }

    private function record(User $user, int $amount, int $balance, string $type, array $meta): CreditTransaction
    {
        return CreditTransaction::create([
            'user_id' => $user->id,
            'amount' => $amount,
            'balance_after' => $balance,
            'type' => $type,
            'product_id' => $meta['product_id'] ?? null,
            'order_id' => $meta['order_id'] ?? null,
            'created_by' => $meta['created_by'] ?? null,
            'note' => $meta['note'] ?? null,
        ]);
    }
}
