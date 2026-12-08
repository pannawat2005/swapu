<?php

// ============================================================================
// ไฟล์: swapu-api/app/Models/Announcement.php
// หน้าที่: Model ตาราง announcements = ป๊อปอัปโปสเตอร์/โปรโมชัน (แอดมินสร้างที่ /admin/announcements)
//         มีฟังก์ชันเลือกว่าผู้ใช้คนหนึ่งควรเห็นประกาศไหนตอนนี้
// ============================================================================

namespace App\Models; // ที่อยู่ของคลาส

use Illuminate\Database\Eloquent\Model; // คลาสแม่ของ Model
use Illuminate\Support\Facades\DB; // query ตรงๆ
use Illuminate\Support\Facades\Storage; // สร้าง URL ไฟล์

class Announcement extends Model
{
    protected $guarded = []; // อนุญาตให้กรอกทุกช่อง

    // แปลงชนิดข้อมูล
    protected function casts(): array
    {
        return [
            'is_active' => 'boolean', // เปิดใช้งานไหม
            'starts_at' => 'datetime', // เวลาเริ่มแสดง
            'ends_at' => 'datetime', // เวลาหยุดแสดง
        ];
    }

    // URL รูปโปสเตอร์ (ไม่มีรูป = null)
    public function imageUrl(): ?string
    {
        return $this->image_path ? Storage::disk('public')->url($this->image_path) : null;
    }

    /** ตรงกลุ่มเป้าหมายไหม: ทุกคน หรือบัญชีที่อายุไม่เกิน new_user_days วัน (คำนวณใน PHP ให้ได้ผลเหมือนกันทุกฐานข้อมูล) */
    public function matchesAudience(User $user): bool
    {
        // ไม่ใช่เฉพาะบัญชีใหม่ = ทุกคนเห็น
        if ($this->audience !== 'new_users') {
            return true;
        }

        return $user->created_at->gte(now()->subDays($this->new_user_days ?? 0)); // สมัครภายใน N วันล่าสุด
    }

    /**
     * ประกาศที่ควรเด้งให้ผู้ใช้คนนี้ตอนนี้ (ลำดับความสำคัญสูงสุด 1 อัน):
     * เปิดอยู่, อยู่ในช่วงเวลา, ตรงกลุ่มเป้าหมาย และยังไม่ได้กด "ไม่ต้องแสดงอีก"
     */
    public static function nextFor(User $user): ?self
    {
        $dismissed = DB::table('announcement_dismissals')->where('user_id', $user->id)->pluck('announcement_id'); // ที่ผู้ใช้กด "ไม่ต้องแสดงอีก"

        return static::query()
            ->where('is_active', true) // เปิดอยู่
            ->where(fn ($q) => $q->whereNull('starts_at')->orWhere('starts_at', '<=', now())) // เริ่มแล้ว (หรือไม่ได้กำหนด)
            ->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>', now())) // ยังไม่หมด (หรือไม่ได้กำหนด)
            ->whereNotIn('id', $dismissed) // ยังไม่ได้ปิดถาวร
            ->orderByDesc('priority') // ลำดับความสำคัญสูงก่อน
            ->orderByDesc('id') // ใหม่ก่อน
            ->get()
            ->first(fn (self $a) => $a->matchesAudience($user)); // อันแรกที่ตรงกลุ่มเป้าหมาย
    }
}
