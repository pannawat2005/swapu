<?php

namespace App\Http\Resources;

use App\Models\Message;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * ข้อความแชท (ต้องตั้ง relation conversation.product ไว้ก่อน เพื่อให้รู้ว่าใครเป็นผู้ขาย)
 *
 * @mixin \App\Models\Message
 */
class MessageResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $viewer = $request->user();
        $isSeller = $this->conversation->isSeller($viewer);

        return [
            'id' => $this->id,
            'type' => $this->type,
            'body' => $this->body,
            'mine' => $this->sender_id === $viewer->id,
            'sender' => ['id' => $this->sender->id, 'name' => $this->sender->name],
            // ไฟล์เปิดดูผ่าน endpoint ที่ตรวจสิทธิ์ (ไม่มีลิงก์สาธารณะ)
            'file_url' => $this->hasFile() ? "messages/{$this->id}/file" : null,
            'confirmed_at' => $this->confirmed_at,
            // ผู้ขายกดยืนยันได้เฉพาะสลิปที่ยังไม่ยืนยัน
            'can_confirm' => $this->type === Message::SLIP && $this->confirmed_at === null && $isSeller,
            'created_at' => $this->created_at,
        ];
    }
}
