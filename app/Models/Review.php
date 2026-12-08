<?php

// ============================================================================
// ไฟล์: swapu-api/app/Models/Review.php
// หน้าที่: Model ตาราง reviews = รีวิวให้คะแนน 1-5 ดาว ระหว่างผู้เช่ากับเจ้าของ หรือผู้ซื้อกับผู้ขาย
//         แสดงในหน้า /users/:id และหน้าสินค้า
// ============================================================================

namespace App\Models; // ที่อยู่ของคลาส

use Illuminate\Database\Eloquent\Factories\HasFactory; // ใช้สร้างข้อมูลทดสอบ
use Illuminate\Database\Eloquent\Model; // คลาสแม่ของ Model
use Illuminate\Database\Eloquent\Relations\BelongsTo; // ความสัมพันธ์แบบเป็นของ

class Review extends Model
{
    use HasFactory; // เปิดใช้ factory

    // ทุกค่ากำหนดโดย ReviewController ไม่รับจาก request ตรงๆ
    protected $guarded = [];

    // แปลงชนิดข้อมูล
    protected function casts(): array
    {
        return ['rating' => 'integer']; // คะแนนเป็นจำนวนเต็ม
    }

    // รายการเช่าที่รีวิว (รีวิวการเช่า)
    public function rental(): BelongsTo
    {
        return $this->belongsTo(Rental::class);
    }

    /** มีค่าเมื่อเป็นรีวิวการขาย (รีวิวการเช่าใช้ rental แทน) */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class)->withTrashed();
    }

    // คนที่เขียนรีวิว
    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewer_id');
    }

    // คนที่ถูกรีวิว
    public function reviewee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewee_id');
    }

    /**
     * คะแนนเฉลี่ย (ปัดหนึ่งตำแหน่ง) และจำนวนรีวิวที่ผู้ใช้คนนี้ได้รับ
     *
     * @return array{avg: float|null, count: int}
     */
    public static function statsFor(int $userId): array
    {
        $row = static::where('reviewee_id', $userId)->selectRaw('avg(rating) as a, count(*) as n')->first(); // ค่าเฉลี่ยและจำนวน
        $count = (int) $row->n; // จำนวนรีวิว

        return ['avg' => $count > 0 ? round((float) $row->a, 1) : null, 'count' => $count]; // ไม่มีรีวิว = avg เป็น null
    }
}
