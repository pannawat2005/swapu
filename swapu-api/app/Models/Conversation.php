<?php

// ============================================================================
// ไฟล์: swapu-api/app/Models/Conversation.php
// หน้าที่: Model ตาราง conversations = ห้องแชท (1 ห้อง = สินค้า 1 ชิ้น + ผู้ซื้อ 1 คน, ผู้ขาย = เจ้าของสินค้า)
//         มีฟังก์ชันตรวจว่าใครอยู่ในห้อง / ใครเปิดดูได้
// ============================================================================

namespace App\Models; // ที่อยู่ของคลาส

use Illuminate\Database\Eloquent\Factories\HasFactory; // ใช้สร้างข้อมูลทดสอบ
use Illuminate\Database\Eloquent\Model; // คลาสแม่ของ Model
use Illuminate\Database\Eloquent\Relations\BelongsTo; // ความสัมพันธ์แบบเป็นของ
use Illuminate\Database\Eloquent\Relations\HasMany; // หนึ่งต่อหลาย
use Illuminate\Database\Eloquent\Relations\HasOne; // หนึ่งต่อหนึ่ง

class Conversation extends Model
{
    use HasFactory; // เปิดใช้ factory

    protected $guarded = []; // อนุญาตให้กรอกทุกช่อง

    // แปลงชนิดข้อมูล
    protected function casts(): array
    {
        return [
            'last_message_at' => 'datetime', // เวลาข้อความล่าสุด
            'purchase_requested_at' => 'datetime', // เวลาที่ผู้ซื้อกด "ขอซื้อ" (null = ไม่มีคำขอค้าง)
        ];
    }

    // สินค้าของห้อง (รวมที่ถูกลบ)
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class)->withTrashed();
    }

    // ผู้ซื้อ
    public function buyer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'buyer_id');
    }

    // ข้อความทั้งหมด
    public function messages(): HasMany
    {
        return $this->hasMany(Message::class);
    }

    // ข้อความล่าสุด 1 ข้อความ
    public function latestMessage(): HasOne
    {
        return $this->hasOne(Message::class)->latestOfMany();
    }

    // id ผู้ขาย (= เจ้าของสินค้า)
    public function sellerId(): int
    {
        return $this->product->user_id;
    }

    // ผู้ใช้คนนี้อยู่ในห้องไหม (ผู้ซื้อหรือผู้ขาย)
    public function isParticipant(User $user): bool
    {
        return $user->id === $this->buyer_id || $user->id === $this->sellerId();
    }

    // ผู้ใช้คนนี้เป็นผู้ขายไหม
    public function isSeller(User $user): bool
    {
        return $user->id === $this->sellerId();
    }

    /** คอลัมน์ "อ่านถึงข้อความที่" ของผู้ใช้คนนี้ในห้องนี้ */
    public function readColumn(User $user): string
    {
        return $this->isSeller($user) ? 'seller_read_id' : 'buyer_read_id';
    }

    /**
     * เปิดดูได้: ผู้ร่วมสนทนา หรือแอดมินเมื่อมีผู้ใช้กดรายงานการสนทนานี้
     * (แอดมินอ่านแชทห้องอื่นที่ไม่มีการรายงานไม่ได้)
     */
    public function canBeViewedBy(User $user): bool
    {
        // อยู่ในห้อง: ดูได้
        if ($this->isParticipant($user)) {
            return true;
        }

        return $user->isAdmin() && Report::where('target_type', 'conversation')->where('target_id', $this->id)->exists(); // แอดมิน + มีรายงานห้องนี้
    }
}
