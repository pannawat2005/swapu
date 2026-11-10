<?php

namespace App\Http\Resources;

use App\Services\CreditService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

/** @mixin \App\Models\Product */
class ProductResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'description' => $this->description,
            'condition' => $this->condition,
            'pickup_point' => $this->pickup_point,
            'type' => $this->type->value,
            'price' => $this->price,
            'rent_price_per_day' => $this->rent_price_per_day,
            'deposit' => $this->deposit,
            'status' => $this->status->value,
            'category' => $this->whenLoaded('category', fn () => [
                'id' => $this->category->id,
                'name' => $this->category->name,
                'slug' => $this->category->slug,
            ]),
            'owner' => $this->whenLoaded('owner', fn () => [
                'id' => $this->owner->id,
                'name' => $this->owner->name,
            ]),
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
            'expires_at' => $this->expires_at,
            'expired' => $this->isExpired(),
            'days_left' => $this->expires_at ? max(0, (int) ceil(now()->diffInHours($this->expires_at, false) / 24)) : null,
            'created_at' => $this->created_at,
        ];
    }
}
