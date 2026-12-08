<?php

// ============================================================================
// ไฟล์: swapu-api/app/Models/Product.php
// หน้าที่: Model ตาราง products = ประกาศสินค้า (ขาย/ให้เช่า) ลบแบบ soft delete (ยังอยู่ในฐานข้อมูล กู้คืนได้)
// ============================================================================

namespace App\Models; // ที่อยู่ของคลาส

use App\Enums\ProductStatus; // enum สถานะ
use App\Enums\ProductType; // enum ประเภท
use Illuminate\Database\Eloquent\Builder; // ตัวสร้าง query
use Illuminate\Database\Eloquent\Factories\HasFactory; // ใช้สร้างข้อมูลทดสอบ
use Illuminate\Database\Eloquent\Model; // คลาสแม่ของ Model
use Illuminate\Database\Eloquent\Relations\BelongsTo; // ความสัมพันธ์แบบเป็นของ
use Illuminate\Database\Eloquent\Relations\BelongsToMany; // หลายต่อหลาย
use Illuminate\Database\Eloquent\Relations\HasMany; // หนึ่งต่อหลาย
use Illuminate\Database\Eloquent\SoftDeletes; // ลบแบบซ่อน (deleted_at)

class Product extends Model
{
    use HasFactory, SoftDeletes; // เปิดใช้ factory + soft delete

    // user_id ไม่อยู่ใน fillable: ต้องกำหนดจากผู้ล็อกอินเสมอ ห้ามรับจาก request
    protected $fillable = [
        'category_id', 'title', 'description', 'condition', 'pickup_point', 'type',
        'price', 'rent_price_per_day', 'deposit', 'item_value', 'status',
    ];

    // แปลงชนิดข้อมูล
    protected function casts(): array
    {
        return [
            'type' => ProductType::class, // ประเภท -> enum
            'status' => ProductStatus::class, // สถานะ -> enum
            'expires_at' => 'datetime', // วันหมดอายุ
            'sold_at' => 'datetime', // วันที่ขาย (ของขายที่ปิดแล้ว)
        ];
    }

    /** ประกาศที่ยังไม่หมดอายุ (ไม่มีวันหมดอายุ = ยังใช้ได้) */
    public function scopeLive(Builder $query): Builder
    {
        return $query->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()));
    }

    // หมดอายุแล้วไหม
    public function isExpired(): bool
    {
        return $this->expires_at !== null && $this->expires_at->isPast();
    }

    // เจ้าของประกาศ
    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    // หมวดหมู่
    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    // รูป (เรียงตามลำดับ)
    public function images(): HasMany
    {
        return $this->hasMany(ProductImage::class)->orderBy('position');
    }

    /** ผู้ซื้อที่ผู้ขายกด "ขายให้คนนี้" (มีค่าเมื่อสินค้าขายแล้ว) */
    public function buyer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'buyer_id');
    }

    /** ห้องแชทของประกาศนี้ (หนึ่งห้องต่อผู้ซื้อหนึ่งคน) */
    public function conversations(): HasMany
    {
        return $this->hasMany(Conversation::class);
    }

    // ผู้ใช้ที่บันทึกสินค้านี้ไว้ (ตาราง wishlists)
    public function wishlistedBy(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'wishlists')->withTimestamps();
    }
}
