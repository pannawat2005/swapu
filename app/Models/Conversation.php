<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Conversation extends Model
{
    use HasFactory;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['last_message_at' => 'datetime'];
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class)->withTrashed();
    }

    public function buyer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'buyer_id');
    }

    public function messages(): HasMany
    {
        return $this->hasMany(Message::class);
    }

    public function latestMessage(): HasOne
    {
        return $this->hasOne(Message::class)->latestOfMany();
    }

    public function sellerId(): int
    {
        return $this->product->user_id;
    }

    public function isParticipant(User $user): bool
    {
        return $user->id === $this->buyer_id || $user->id === $this->sellerId();
    }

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
        if ($this->isParticipant($user)) {
            return true;
        }

        return $user->isAdmin() && Report::where('target_type', 'conversation')->where('target_id', $this->id)->exists();
    }
}
