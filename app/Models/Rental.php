<?php

namespace App\Models;

use App\Enums\RentalStatus;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Rental extends Model
{
    use HasFactory;

    // ทุกค่าคำนวณและกำหนดโดยเซิร์ฟเวอร์ (RentalService) ไม่รับจาก request
    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'start_date' => 'date:Y-m-d',
            'end_date' => 'date:Y-m-d',
            'status' => RentalStatus::class,
        ];
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class)->withTrashed();
    }

    public function renter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'renter_id');
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(Review::class);
    }

    /**
     * การกระทำที่ผู้ใช้คนนี้ทำได้กับรายการเช่านี้ในสถานะปัจจุบัน
     * (ตัวเดียวกับที่ตรวจตอนกดจริง และส่งให้หน้าบ้านใช้แสดงปุ่ม)
     *
     * @return list<string> approve|reject|cancel|pickup|return
     */
    public function actionsFor(User $user): array
    {
        $isOwner = $user->id === $this->product->user_id;
        $isRenter = $user->id === $this->renter_id;

        return match ($this->status) {
            RentalStatus::Pending => array_values(array_filter([
                $isOwner ? 'approve' : null,
                $isOwner ? 'reject' : null,
                $isRenter ? 'cancel' : null,
            ])),
            RentalStatus::Approved => array_values(array_filter([
                $isOwner ? 'pickup' : null,
                ($isOwner || $isRenter) ? 'cancel' : null,
            ])),
            RentalStatus::PickedUp => $isOwner ? ['return'] : [],
            default => [],
        };
    }
}
