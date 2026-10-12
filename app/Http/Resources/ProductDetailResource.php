<?php

namespace App\Http\Resources;

use App\Enums\ProductType;
use App\Enums\RentalStatus;
use App\Models\Rental;
use App\Models\Review;
use App\Models\User;
use Illuminate\Http\Request;

/**
 * หน้ารายละเอียดสินค้า: เพิ่มช่องทางติดต่อของเจ้าของ
 * - สินค้าขาย: นักศึกษาที่ล็อกอินเห็นได้
 * - สินค้าเช่า: เห็นเฉพาะเจ้าของ แอดมิน และผู้เช่าที่เจ้าของรับคำขอแล้ว
 *
 * @mixin \App\Models\Product
 */
class ProductDetailResource extends ProductResource
{
    public function toArray(Request $request): array
    {
        $data = parent::toArray($request);

        $visible = $request->user() !== null && $this->contactVisibleTo($request->user());
        $stats = Review::statsFor($this->owner->id);

        $data['owner'] = [
            'id' => $this->owner->id,
            'name' => $this->owner->name,
            'contact' => $visible ? $this->owner->contact : null,
            // true = มีกติกาซ่อนไว้ (สินค้าเช่าที่ยังไม่ได้รับคำขอ) ให้หน้าบ้านบอกเหตุผล
            'contact_locked' => $this->type === ProductType::Rent && ! $visible,
            'rating_avg' => $stats['avg'],
            'rating_count' => $stats['count'],
        ];

        return $data;
    }

    private function contactVisibleTo(User $viewer): bool
    {
        if ($this->type === ProductType::Sale) {
            return true;
        }
        if ($viewer->id === $this->user_id || $viewer->isAdmin()) {
            return true;
        }

        return Rental::where('product_id', $this->id)
            ->where('renter_id', $viewer->id)
            ->whereIn('status', array_map(fn ($s) => $s->value, RentalStatus::occupying()))
            ->exists();
    }
}
