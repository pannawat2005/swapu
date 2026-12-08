<?php

// ============================================================================
// ไฟล์: swapu-api/app/Models/Rental.php
// หน้าที่: Model ตาราง rentals = รายการเช่า (สินค้า, ผู้เช่า, ช่วงวัน, ยอดเงินที่ล็อกไว้ ณ ตอนขอ, สถานะ)
//         actionsFor() = ที่เดียวที่ตัดสินว่าใครกดปุ่มอะไรได้ (รับ/ปฏิเสธ/ยกเลิก/ส่งมอบ/รับคืน)
// ============================================================================

namespace App\Models; // ที่อยู่ของคลาส

use App\Enums\RentalStatus; // enum สถานะการเช่า
use Illuminate\Database\Eloquent\Factories\HasFactory; // ใช้สร้างข้อมูลทดสอบ
use Illuminate\Database\Eloquent\Model; // คลาสแม่ของ Model
use Illuminate\Database\Eloquent\Relations\BelongsTo; // ความสัมพันธ์แบบเป็นของ
use Illuminate\Database\Eloquent\Relations\HasMany; // ความสัมพันธ์หนึ่งต่อหลาย

class Rental extends Model
{
    use HasFactory; // เปิดใช้ factory

    // ทุกค่าคำนวณและกำหนดโดยเซิร์ฟเวอร์ (RentalService) ไม่รับจาก request
    protected $guarded = [];

    // แปลงชนิดข้อมูล
    protected function casts(): array
    {
        return [
            'start_date' => 'date:Y-m-d', // วันเริ่ม
            'end_date' => 'date:Y-m-d', // วันคืน
            'status' => RentalStatus::class, // สถานะ -> enum
        ];
    }

    // สินค้าที่เช่า (รวมที่ถูกลบ)
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class)->withTrashed();
    }

    // ผู้เช่า
    public function renter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'renter_id');
    }

    // รีวิวของการเช่านี้ (สูงสุด 2: ผู้เช่า + เจ้าของ)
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
        $isOwner = $user->id === $this->product->user_id; // เป็นเจ้าของสินค้าไหม
        $isRenter = $user->id === $this->renter_id; // เป็นผู้เช่าไหม

        return match ($this->status) {
            // รอตอบรับ: เจ้าของรับ/ปฏิเสธ, ผู้เช่ายกเลิก
            RentalStatus::Pending => array_values(array_filter([
                $isOwner ? 'approve' : null,
                $isOwner ? 'reject' : null,
                $isRenter ? 'cancel' : null,
            ])),
            // รับแล้ว: เจ้าของกดส่งมอบ, ทั้งสองฝ่ายยกเลิกได้
            RentalStatus::Approved => array_values(array_filter([
                $isOwner ? 'pickup' : null,
                ($isOwner || $isRenter) ? 'cancel' : null,
            ])),
            // กำลังเช่า: เจ้าของกดรับคืน
            RentalStatus::PickedUp => $isOwner ? ['return'] : [],
            // สถานะอื่น (จบแล้ว): ไม่มีปุ่ม
            default => [],
        };
    }
}
