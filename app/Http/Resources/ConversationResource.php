<?php

namespace App\Http\Resources;

use App\Enums\ProductStatus;
use App\Enums\ProductType;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

/** @mixin \App\Models\Conversation */
class ConversationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $viewer = $request->user();
        $product = $this->product;
        $seller = $product->owner;
        $isParticipant = $this->isParticipant($viewer);
        $isSeller = $this->isSeller($viewer);
        $image = $product->images->first();
        $last = $this->latestMessage;

        $sale = 'none';
        if ($product->buyer_id !== null) {
            $sale = $product->buyer_id === $this->buyer_id ? 'to_buyer' : 'to_other';
        }

        return [
            'id' => $this->id,
            'role' => $isParticipant ? ($isSeller ? 'seller' : 'buyer') : 'admin',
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
            'buyer' => ['id' => $this->buyer->id, 'name' => $this->buyer->name],
            'seller' => ['id' => $seller->id, 'name' => $seller->name],
            'other' => $isParticipant ? ($isSeller
                ? ['id' => $this->buyer->id, 'name' => $this->buyer->name]
                : ['id' => $seller->id, 'name' => $seller->name]) : null,
            'last_message' => $last ? [
                'type' => $last->type,
                'body' => $last->type === 'text' || $last->type === 'system' ? mb_substr((string) $last->body, 0, 80) : null,
                'mine' => $last->sender_id === $viewer->id,
                'at' => $last->created_at,
            ] : null,
            'last_message_at' => $this->last_message_at,
            // ฉันบล็อกคู่สนทนาอยู่ไหม (ส่งเฉพาะตอนเปิดห้อง ไม่ส่งในรายการห้อง)
            'blocked_by_me' => $this->when(
                array_key_exists('blocked_by_me', $this->resource->getAttributes()),
                fn () => (bool) $this->blocked_by_me,
            ),
            'unread' => (int) ($this->unread_count ?? 0),
            // ขายให้ผู้ซื้อคนนี้ได้: เฉพาะผู้ขาย สินค้าขายที่ยังไม่ปิด
            'sale' => $sale,
            'can_sell' => $isSeller
                && $product->type === ProductType::Sale
                && $product->status !== ProductStatus::Closed
                && ! $product->trashed(),
        ];
    }
}
