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
        $myReview = $this->reviews->firstWhere('reviewer_id', $request->user()->id);
        $showContacts = in_array($this->status, \App\Enums\RentalStatus::occupying(), true);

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
            // ช่องทางติดต่อของอีกฝ่ายเปิดให้เห็นเมื่อเจ้าของรับคำขอแล้ว (จะได้นัดรับของกัน)
            'renter' => [
                'id' => $this->renter->id,
                'name' => $this->renter->name,
                'contact' => $showContacts ? $this->renter->contact : null,
            ],
            'owner' => [
                'id' => $this->product->owner->id,
                'name' => $this->product->owner->name,
                'contact' => $showContacts ? $this->product->owner->contact : null,
            ],
            // ปุ่มที่ผู้ใช้คนนี้กดได้ตอนนี้ (หน้าบ้านไม่ต้องคิดกติกาเอง)
            'actions' => $this->actionsFor($request->user()),
            // รีวิวของผู้ใช้คนนี้ต่อรายการนี้ (ให้ได้หลังคืนของแล้ว ครั้งเดียว)
            'my_review' => $myReview ? ['rating' => $myReview->rating, 'comment' => $myReview->comment] : null,
            'can_review' => $this->status === \App\Enums\RentalStatus::Returned
                && ! $myReview
                && ($request->user()->id === $this->renter_id || $request->user()->id === $this->product->user_id),
        ];
    }
}
