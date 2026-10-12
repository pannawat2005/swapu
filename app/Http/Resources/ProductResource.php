<?php

namespace App\Http\Resources;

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
            'created_at' => $this->created_at,
        ];
    }
}
