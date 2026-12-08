<?php

// ============================================================================
// ไฟล์: swapu-api/app/Models/Message.php
// หน้าที่: Model ตาราง messages = ข้อความในห้องแชท (ข้อความ, รูป, สลิปโอนเงิน, ข้อความระบบ)
//         ไฟล์แนบเก็บใน disk ส่วนตัว (storage/app/private/chat/...)
// ============================================================================

namespace App\Models; // ที่อยู่ของคลาส

use Illuminate\Database\Eloquent\Factories\HasFactory; // ใช้สร้างข้อมูลทดสอบ
use Illuminate\Database\Eloquent\Model; // คลาสแม่ของ Model
use Illuminate\Database\Eloquent\Relations\BelongsTo; // ความสัมพันธ์แบบเป็นของ

class Message extends Model
{
    use HasFactory; // เปิดใช้ factory

    public const TEXT = 'text'; // ข้อความธรรมดา
    public const IMAGE = 'image'; // รูป
    public const SLIP = 'slip'; // สลิปโอนเงิน (ผู้ซื้อส่ง)
    public const SYSTEM = 'system'; // ข้อความระบบ (เช่น ยืนยันรับเงินแล้ว)

    protected $guarded = []; // อนุญาตให้กรอกทุกช่อง

    // แปลงชนิดข้อมูล
    protected function casts(): array
    {
        return ['confirmed_at' => 'datetime']; // เวลายืนยันสลิป -> วันเวลา
    }

    // ห้องแชทที่ข้อความนี้อยู่
    public function conversation(): BelongsTo
    {
        return $this->belongsTo(Conversation::class);
    }

    // ผู้ส่ง
    public function sender(): BelongsTo
    {
        return $this->belongsTo(User::class, 'sender_id');
    }

    // มีไฟล์แนบไหม
    public function hasFile(): bool
    {
        return $this->file_path !== null;
    }
}
