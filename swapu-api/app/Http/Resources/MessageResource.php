<?php

// ============================================================================
// ไฟล์: swapu-api/app/Http/Resources/MessageResource.php
// หน้าที่: แปลงข้อความแชท 1 ข้อความเป็น JSON ที่ส่งให้หน้าเว็บ (ใครส่ง, ของเราไหม, ไฟล์แนบ, ยืนยันสลิปได้ไหม)
// ใช้ที่: MessageController, Admin\ConversationController
// ============================================================================

namespace App\Http\Resources; // ที่อยู่ของคลาส

use App\Models\Message; // Model ข้อความ
use Illuminate\Http\Request; // คำขอ HTTP
use Illuminate\Http\Resources\Json\JsonResource; // คลาสแม่ของ Resource

/**
 * ข้อความแชท (ต้องตั้ง relation conversation.product ไว้ก่อน เพื่อให้รู้ว่าใครเป็นผู้ขาย)
 *
 * @mixin \App\Models\Message
 */
class MessageResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $viewer = $request->user(); // คนที่ดู
        $isSeller = $this->conversation->isSeller($viewer); // คนที่ดูเป็นผู้ขายไหม

        return [
            'id' => $this->id, // รหัสข้อความ
            'type' => $this->type, // text / image / slip / system
            'body' => $this->body, // ข้อความ
            'mine' => $this->sender_id === $viewer->id, // เป็นข้อความของคนที่ดูไหม
            'sender' => ['id' => $this->sender->id, 'name' => $this->sender->name], // ผู้ส่ง
            // ไฟล์เปิดดูผ่าน endpoint ที่ตรวจสิทธิ์ (ไม่มีลิงก์สาธารณะ)
            'file_url' => $this->hasFile() ? "messages/{$this->id}/file" : null,
            'confirmed_at' => $this->confirmed_at, // เวลาที่ผู้ขายยืนยันสลิป
            // ผู้ขายกดยืนยันได้เฉพาะสลิปที่ยังไม่ยืนยัน
            'can_confirm' => $this->type === Message::SLIP && $this->confirmed_at === null && $isSeller,
            'created_at' => $this->created_at, // เวลาส่ง
        ];
    }
}
