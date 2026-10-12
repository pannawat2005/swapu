<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class Announcement extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
        ];
    }

    public function imageUrl(): ?string
    {
        return $this->image_path ? Storage::disk('public')->url($this->image_path) : null;
    }

    /** ตรงกลุ่มเป้าหมายไหม: ทุกคน หรือบัญชีที่อายุไม่เกิน new_user_days วัน (คำนวณใน PHP ให้ได้ผลเหมือนกันทุกฐานข้อมูล) */
    public function matchesAudience(User $user): bool
    {
        if ($this->audience !== 'new_users') {
            return true;
        }

        return $user->created_at->gte(now()->subDays($this->new_user_days ?? 0));
    }

    /**
     * ประกาศที่ควรเด้งให้ผู้ใช้คนนี้ตอนนี้ (ลำดับความสำคัญสูงสุด 1 อัน):
     * เปิดอยู่, อยู่ในช่วงเวลา, ตรงกลุ่มเป้าหมาย และยังไม่ได้กด "ไม่ต้องแสดงอีก"
     */
    public static function nextFor(User $user): ?self
    {
        $dismissed = DB::table('announcement_dismissals')->where('user_id', $user->id)->pluck('announcement_id');

        return static::query()
            ->where('is_active', true)
            ->where(fn ($q) => $q->whereNull('starts_at')->orWhere('starts_at', '<=', now()))
            ->where(fn ($q) => $q->whereNull('ends_at')->orWhere('ends_at', '>', now()))
            ->whereNotIn('id', $dismissed)
            ->orderByDesc('priority')
            ->orderByDesc('id')
            ->get()
            ->first(fn (self $a) => $a->matchesAudience($user));
    }
}
