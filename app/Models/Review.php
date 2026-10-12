<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Review extends Model
{
    use HasFactory;

    // ทุกค่ากำหนดโดย ReviewController ไม่รับจาก request ตรงๆ
    protected $guarded = [];

    protected function casts(): array
    {
        return ['rating' => 'integer'];
    }

    public function rental(): BelongsTo
    {
        return $this->belongsTo(Rental::class);
    }

    /** มีค่าเมื่อเป็นรีวิวการขาย (รีวิวการเช่าใช้ rental แทน) */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class)->withTrashed();
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewer_id');
    }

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
        $row = static::where('reviewee_id', $userId)->selectRaw('avg(rating) as a, count(*) as n')->first();
        $count = (int) $row->n;

        return ['avg' => $count > 0 ? round((float) $row->a, 1) : null, 'count' => $count];
    }
}
