<?php

// ============================================================================
// ไฟล์: swapu-api/app/Http/Resources/RentalResource.php
// หน้าที่: แปลงรายการเช่า 1 รายการเป็น JSON (วัน, ยอดเงิน, สินค้า, ผู้เช่า, เจ้าของ, ปุ่มที่กดได้, รีวิว)
// ใช้ที่: RentalController — หน้าเว็บ /rentals
// ============================================================================

namespace App\Http\Resources; // ที่อยู่ของคลาส

use Illuminate\Http\Request; // คำขอ HTTP
use Illuminate\Http\Resources\Json\JsonResource; // คลาสแม่ของ Resource
use Illuminate\Support\Facades\Storage; // สร้าง URL ไฟล์

/** @mixin \App\Models\Rental */
class RentalResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $image = $this->product->images->first(); // รูปแรกของสินค้า
        $myReview = $this->reviews->firstWhere('reviewer_id', $request->user()->id); // รีวิวที่เราเขียน (ถ้ามี)
        $showContacts = in_array($this->status, \App\Enums\RentalStatus::occupying(), true); // เห็นช่องทางติดต่อได้ไหม (รับแล้ว/กำลังเช่า)

        return [
            'id' => $this->id, // รหัสการเช่า
            'status' => $this->status->value, // สถานะ
            'start_date' => $this->start_date->toDateString(), // วันเริ่ม
            'end_date' => $this->end_date->toDateString(), // วันคืน
            'days' => $this->days, // จำนวนวัน
            'price_per_day' => $this->price_per_day, // ค่าเช่าต่อวัน (ณ ตอนขอ)
            'rent_total' => $this->rent_total, // ค่าเช่ารวม
            'deposit' => $this->deposit, // มัดจำ
            'total_amount' => $this->total_amount, // ยอดรวม
            'created_at' => $this->created_at, // วันที่ขอ
            // ห้องแชทของรายการนี้ (สินค้าชิ้นนี้ + ผู้เช่าคนนี้) ให้ปุ่ม "ไปที่แชท" ในหน้าการเช่า
            'conversation_id' => \App\Models\Conversation::where('product_id', $this->product_id)->where('buyer_id', $this->renter_id)->value('id'),
            // สินค้า
            'product' => [
                'id' => $this->product->id,
                'title' => $this->product->title,
                'deleted' => $this->product->trashed(), // ถูกลบแล้วไหม
                'image' => $image ? Storage::disk('public')->url($image->path) : null, // URL รูป
            ],
            // ช่องทางติดต่อของอีกฝ่ายเปิดให้เห็นเมื่อเจ้าของรับคำขอแล้ว (จะได้นัดรับของกัน)
            'renter' => [
                'id' => $this->renter->id,
                'name' => $this->renter->name,
                'contact' => $showContacts ? $this->renter->contact : null,
            ],
            // เจ้าของสินค้า
            'owner' => [
                'id' => $this->product->owner->id,
                'name' => $this->product->owner->name,
                'contact' => $showContacts ? $this->product->owner->contact : null,
            ],
            // ปุ่มที่ผู้ใช้คนนี้กดได้ตอนนี้ (หน้าบ้านไม่ต้องคิดกติกาเอง)
            'actions' => $this->actionsFor($request->user()),
            // รีวิวของผู้ใช้คนนี้ต่อรายการนี้ (ให้ได้หลังคืนของแล้ว ครั้งเดียว)
            'my_review' => $myReview ? ['rating' => $myReview->rating, 'comment' => $myReview->comment] : null,
            // รีวิวได้ไหม: คืนของแล้ว + ยังไม่รีวิว + เป็นผู้เช่าหรือเจ้าของ
            'can_review' => $this->status === \App\Enums\RentalStatus::Returned
                && ! $myReview
                && ($request->user()->id === $this->renter_id || $request->user()->id === $this->product->user_id),
        ];
    }
}
