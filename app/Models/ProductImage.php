<?php

// ============================================================================
// ไฟล์: swapu-api/app/Models/ProductImage.php
// หน้าที่: Model ตาราง product_images = รูปของสินค้า (สูงสุด 5 รูปต่อสินค้า เก็บไฟล์ใน disk public)
// ============================================================================

namespace App\Models; // ที่อยู่ของคลาส

use Illuminate\Database\Eloquent\Factories\HasFactory; // ใช้สร้างข้อมูลทดสอบ
use Illuminate\Database\Eloquent\Model; // คลาสแม่ของ Model
use Illuminate\Database\Eloquent\Relations\BelongsTo; // ความสัมพันธ์แบบเป็นของ

class ProductImage extends Model
{
    use HasFactory; // เปิดใช้ factory

    protected $fillable = ['path', 'position']; // ที่อยู่ไฟล์, ลำดับรูป

    // รูปเป็นของสินค้าหนึ่งชิ้น
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }
}
