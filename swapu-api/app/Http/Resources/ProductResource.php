<?php

// ============================================================================
// ไฟล์: swapu-api/app/Http/Resources/ProductResource.php
// หน้าที่: แปลงสินค้า 1 ชิ้นเป็น JSON สำหรับ "รายการสินค้า" (การ์ด) — ชื่อ, ราคา, รูป, สถานะ, วันหมดอายุ ฯลฯ
//         (หน้ารายละเอียดใช้ ProductDetailResource ซึ่งต่อยอดจากไฟล์นี้)
// ใช้ที่: ProductController, WishlistController, UserProfileController ฯลฯ
// ============================================================================

namespace App\Http\Resources; // ที่อยู่ของคลาส

use App\Models\Product; // Model สินค้า
use App\Services\CreditService; // คำนวณค่าต่ออายุ
use Illuminate\Http\Request; // คำขอ HTTP
use Illuminate\Http\Resources\Json\JsonResource; // คลาสแม่ของ Resource
use Illuminate\Support\Facades\Storage; // สร้าง URL ไฟล์

/** @mixin Product */
class ProductResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id, // รหัส
            'title' => $this->title, // ชื่อ
            'description' => $this->description, // รายละเอียด
            'condition' => $this->condition, // สภาพ
            'pickup_point' => $this->pickup_point, // จุดนัดรับ
            'type' => $this->type->value, // sale / rent
            'price' => $this->price, // ราคาขาย
            'rent_price_per_day' => $this->rent_price_per_day, // ค่าเช่าต่อวัน
            'deposit' => $this->deposit, // มัดจำ
            'item_value' => $this->item_value, // มูลค่าสินค้า (ของให้เช่า)
            'status' => $this->status->value, // สถานะ
            // หมวดหมู่ (เมื่อโหลดมา)
            'category' => $this->whenLoaded('category', fn () => [
                'id' => $this->category->id,
                'name' => $this->category->name,
                'slug' => $this->category->slug,
            ]),
            // เจ้าของ (เมื่อโหลดมา)
            'owner' => $this->whenLoaded('owner', fn () => [
                'id' => $this->owner->id,
                'name' => $this->owner->name,
            ]),
            // รูป (เมื่อโหลดมา) แปลงเป็น URL
            'images' => $this->whenLoaded('images', fn () => $this->images->map(fn ($image) => [
                'id' => $image->id,
                'url' => Storage::disk('public')->url($image->path),
            ])),
            // มีเฉพาะเมื่อโหลดมาด้วย withExists/loadExists (ผู้ใช้คนนี้บันทึกสินค้านี้ไว้ไหม)
            'wishlisted' => $this->when(
                array_key_exists('wishlisted', $this->resource->getAttributes()),
                fn () => (bool) $this->wishlisted,
            ),
            // ประกาศมีอายุ: หมดอายุแล้วไม่แสดงในตลาด เจ้าของต้องต่ออายุด้วยเครดิต
            // เจ้าของเห็นว่าต่ออายุชิ้นนี้ใช้กี่เครดิต (คนอื่นไม่ต้องรู้)
            'renew_cost' => $this->when(
                $request->user()?->id === $this->user_id,
                fn () => $request->user()->isAdmin() ? 0 : app(CreditService::class)->costForProduct($this->resource),
            ),
            'expires_at' => $this->expires_at, // วันหมดอายุ
            'expired' => $this->isExpired(), // หมดอายุแล้วไหม
            'days_left' => $this->expires_at ? max(0, (int) ceil(now()->diffInHours($this->expires_at, false) / 24)) : null, // เหลือกี่วัน
            // สถิติสำหรับเจ้าของประกาศเท่านั้น (หน้า "ประกาศของฉัน")
            'view_count' => $this->when($request->user()?->id === $this->user_id, fn () => (int) $this->view_count),
            // จำนวนห้องแชท (เมื่อโหลดมาด้วย withCount)
            'chat_count' => $this->when(
                array_key_exists('chat_count', $this->resource->getAttributes()),
                fn () => (int) $this->chat_count,
            ),
            'created_at' => $this->created_at, // วันที่ลง
        ];
    }
}
