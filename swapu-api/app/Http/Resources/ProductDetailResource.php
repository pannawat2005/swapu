<?php

// ============================================================================
// ไฟล์: swapu-api/app/Http/Resources/ProductDetailResource.php
// หน้าที่: แปลงสินค้าเป็น JSON สำหรับ "หน้ารายละเอียดสินค้า" (/products/:id) — เพิ่มจาก ProductResource:
//         ข้อมูลผู้ขาย+คะแนน, ช่องทางติดต่อ (ตามสิทธิ์), กล่องการซื้อขาย (deal) สำหรับรีวิว
// ใช้ที่: ProductController::show
// ============================================================================

namespace App\Http\Resources; // ที่อยู่ของคลาส

use App\Enums\ProductType; // enum ประเภท
use App\Enums\RentalStatus; // enum สถานะเช่า
use App\Models\Rental; // Model การเช่า
use App\Models\Review; // Model รีวิว
use App\Models\User; // Model ผู้ใช้
use Illuminate\Http\Request; // คำขอ HTTP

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
        $data = parent::toArray($request); // เริ่มจากข้อมูลของ ProductResource

        $visible = $request->user() !== null && $this->contactVisibleTo($request->user()); // เห็นช่องทางติดต่อไหม
        $stats = Review::statsFor($this->owner->id); // คะแนนผู้ขาย

        // ข้อมูลเจ้าของ (แทนของเดิม)
        $data['owner'] = [
            'id' => $this->owner->id,
            'name' => $this->owner->name,
            'contact' => $visible ? $this->owner->contact : null, // ช่องทางติดต่อ (ตามสิทธิ์)
            // true = มีกติกาซ่อนไว้ (สินค้าเช่าที่ยังไม่ได้รับคำขอ) ให้หน้าบ้านบอกเหตุผล
            'contact_locked' => $this->type === ProductType::Rent && ! $visible,
            'rating_avg' => $stats['avg'], // คะแนนเฉลี่ย
            'rating_count' => $stats['count'], // จำนวนรีวิว
        ];

        $data['deal'] = $this->dealFor($request->user()); // กล่องการซื้อขาย (ถ้ามี)

        return $data;
    }

    /**
     * การขายที่ผู้ขายกด "ขายให้คนนี้" แล้ว: ให้ผู้ซื้อและผู้ขายเห็นปุ่มรีวิวกัน (คนอื่นไม่เห็น)
     */
    private function dealFor(User $viewer): ?array
    {
        // ไม่ใช่สินค้าขาย หรือยังไม่ได้ขายให้ใคร
        if ($this->type !== ProductType::Sale || $this->buyer_id === null) {
            return null;
        }
        $isSeller = $viewer->id === $this->user_id; // เป็นผู้ขายไหม
        // ไม่ใช่ผู้ขายหรือผู้ซื้อ
        if (! $isSeller && $viewer->id !== $this->buyer_id) {
            return null;
        }

        $mine = Review::where('product_id', $this->id)->where('reviewer_id', $viewer->id)->first(); // รีวิวที่เราให้แล้ว
        $counterpart = $isSeller ? User::find($this->buyer_id) : $this->owner; // อีกฝ่าย

        return [
            'counterpart' => ['id' => $counterpart->id, 'name' => $counterpart->name], // อีกฝ่าย
            'my_role' => $isSeller ? 'seller' : 'buyer', // บทบาทเรา
            'can_review' => $mine === null, // ยังรีวิวได้ไหม
            'my_review' => $mine ? ['rating' => $mine->rating, 'comment' => $mine->comment] : null, // รีวิวที่ให้แล้ว
        ];
    }

    // ผู้ใช้คนนี้เห็นช่องทางติดต่อของเจ้าของไหม
    private function contactVisibleTo(User $viewer): bool
    {
        // สินค้าขาย: ทุกคนที่ล็อกอินเห็น
        if ($this->type === ProductType::Sale) {
            return true;
        }
        // เจ้าของเองหรือแอดมิน: เห็น
        if ($viewer->id === $this->user_id || $viewer->isAdmin()) {
            return true;
        }

        // ผู้เช่าที่เจ้าของรับคำขอแล้ว (หรือกำลังเช่า): เห็น
        return Rental::where('product_id', $this->id)
            ->where('renter_id', $viewer->id)
            ->whereIn('status', array_map(fn ($s) => $s->value, RentalStatus::occupying()))
            ->exists();
    }
}
