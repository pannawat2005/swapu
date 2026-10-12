<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

/** @mixin \App\Models\Rental */
class RentalResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $image = $this->product->images->first();

        return [
            'id' => $this->id,
            'status' => $this->status->value,
            'start_date' => $this->start_date->toDateString(),
            'end_date' => $this->end_date->toDateString(),
            'days' => $this->days,
            'price_per_day' => $this->price_per_day,
            'rent_total' => $this->rent_total,
            'deposit' => $this->deposit,
            'total_amount' => $this->total_amount,
            'created_at' => $this->created_at,
            'product' => [
                'id' => $this->product->id,
                'title' => $this->product->title,
                'deleted' => $this->product->trashed(),
                'image' => $image ? Storage::disk('public')->url($image->path) : null,
            ],
            'renter' => ['id' => $this->renter->id, 'name' => $this->renter->name],
            'owner' => ['id' => $this->product->owner->id, 'name' => $this->product->owner->name],
            // ปุ่มที่ผู้ใช้คนนี้กดได้ตอนนี้ (หน้าบ้านไม่ต้องคิดกติกาเอง)
            'actions' => $this->actionsFor($request->user()),
        ];
    }
}
