<?php

// ============================================================================
// ไฟล์: swapu-api/app/Models/UserBlock.php
// หน้าที่: Model ตาราง user_blocks = การบล็อกผู้ใช้ (บล็อกแล้วแชทหากันไม่ได้)
// ใช้ที่: BlockController, ConversationController, MessageController
// ============================================================================

namespace App\Models; // ที่อยู่ของคลาส

use Illuminate\Database\Eloquent\Builder; // ตัวสร้าง query
use Illuminate\Database\Eloquent\Model; // คลาสแม่ของ Model

class UserBlock extends Model
{
    protected $guarded = []; // อนุญาตให้กรอกทุกช่อง (blocker_id, blocked_id)

    /** การบล็อกระหว่างสองคน ไม่ว่าใครบล็อกใคร */
    public function scopeBetween(Builder $query, int $a, int $b): Builder
    {
        // (a บล็อก b) หรือ (b บล็อก a)
        return $query->where(fn ($q) => $q
            ->where(fn ($w) => $w->where('blocker_id', $a)->where('blocked_id', $b))
            ->orWhere(fn ($w) => $w->where('blocker_id', $b)->where('blocked_id', $a)));
    }
}
