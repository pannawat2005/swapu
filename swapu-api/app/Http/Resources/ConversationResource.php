<?php

// ============================================================================
// ไฟล์: swapu-api/app/Http/Resources/ConversationResource.php
// หน้าที่: แปลงห้องแชทเป็น JSON (บทบาทเรา, สินค้า, ผู้ซื้อ/ผู้ขาย/อีกฝ่าย, ข้อความล่าสุด, ยังไม่อ่าน, บล็อก, ขายแล้ว)
// ใช้ที่: ConversationController, Admin\ConversationController — หน้าเว็บ /chats, /chats/:id
// ============================================================================

namespace App\Http\Resources; // ที่อยู่ของคลาส

use App\Enums\ProductStatus; // enum สถานะสินค้า
use App\Enums\ProductType; // enum ประเภทสินค้า
use Illuminate\Http\Request; // คำขอ HTTP
use Illuminate\Http\Resources\Json\JsonResource; // คลาสแม่ของ Resource
use Illuminate\Support\Facades\Storage; // สร้าง URL ไฟล์

/** @mixin \App\Models\Conversation */
class ConversationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $viewer = $request->user(); // คนที่ดู
        $product = $this->product; // สินค้าของห้อง
        $seller = $product->owner; // ผู้ขาย = เจ้าของสินค้า
        $isParticipant = $this->isParticipant($viewer); // คนที่ดูอยู่ในห้องไหม (ไม่ใช่ = แอดมิน)
        $isSeller = $this->isSeller($viewer); // คนที่ดูเป็นผู้ขายไหม
        $image = $product->images->first(); // รูปแรก
        $last = $this->latestMessage; // ข้อความล่าสุด

        // สถานะการขาย: none / to_buyer (ขายให้คนนี้) / to_other (ขายให้คนอื่น)
        $sale = 'none';
        if ($product->buyer_id !== null) {
            $sale = $product->buyer_id === $this->buyer_id ? 'to_buyer' : 'to_other';
        }

        return [
            'id' => $this->id, // รหัสห้อง
            'role' => $isParticipant ? ($isSeller ? 'seller' : 'buyer') : 'admin', // บทบาทของคนที่ดู
            // สินค้า
            'product' => [
                'id' => $product->id,
                'title' => $product->title,
                'type' => $product->type->value,
                'status' => $product->status->value,
                'price' => $product->price,
                'rent_price_per_day' => $product->rent_price_per_day,
                'deposit' => $product->deposit,
                'image' => $image ? Storage::disk('public')->url($image->path) : null,
                'deleted' => $product->trashed(),
            ],
            'buyer' => ['id' => $this->buyer->id, 'name' => $this->buyer->name], // ผู้ซื้อ
            'seller' => ['id' => $seller->id, 'name' => $seller->name], // ผู้ขาย
            // อีกฝ่ายของคนที่ดู (แอดมิน = null)
            'other' => $isParticipant ? ($isSeller
                ? ['id' => $this->buyer->id, 'name' => $this->buyer->name]
                : ['id' => $seller->id, 'name' => $seller->name]) : null,
            // ข้อความล่าสุด (ตัดเหลือ 80 ตัวอักษร)
            'last_message' => $last ? [
                'type' => $last->type,
                'body' => $last->type === 'text' || $last->type === 'system' ? mb_substr((string) $last->body, 0, 80) : null,
                'mine' => $last->sender_id === $viewer->id,
                'at' => $last->created_at,
            ] : null,
            'last_message_at' => $this->last_message_at, // เวลาข้อความล่าสุด
            // ฉันบล็อกคู่สนทนาอยู่ไหม (ส่งเฉพาะตอนเปิดห้อง ไม่ส่งในรายการห้อง)
            'blocked_by_me' => $this->when(
                array_key_exists('blocked_by_me', $this->resource->getAttributes()),
                fn () => (bool) $this->blocked_by_me,
            ),
            'unread' => (int) ($this->unread_count ?? 0), // จำนวนข้อความที่ยังไม่อ่าน
            // ขายให้ผู้ซื้อคนนี้ได้: เฉพาะผู้ขาย สินค้าขายที่ยังไม่ปิด
            'sale' => $sale,
            'purchase_requested' => $this->purchase_requested_at !== null, // ผู้ซื้อกด "ขอซื้อ" ค้างอยู่ไหม
            'can_sell' => $isSeller
                && $product->type === ProductType::Sale
                && $product->status !== ProductStatus::Closed
                && ! $product->trashed(),
        ];
    }
}
