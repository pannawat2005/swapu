<?php

// ============================================================================
// ไฟล์: swapu-api/app/Models/Category.php
// หน้าที่: Model ตาราง categories = หมวดหมู่สินค้า (หนังสือ, เครื่องใช้ไฟฟ้า ฯลฯ)
// ============================================================================

namespace App\Models; // ที่อยู่ของคลาส

use Illuminate\Database\Eloquent\Factories\HasFactory; // ใช้สร้างข้อมูลทดสอบ
use Illuminate\Database\Eloquent\Model; // คลาสแม่ของ Model
use Illuminate\Database\Eloquent\Relations\HasMany; // ความสัมพันธ์แบบหนึ่งต่อหลาย

class Category extends Model
{
    use HasFactory; // เปิดใช้ factory

    protected $fillable = ['name', 'slug']; // ชื่อ, slug (ใช้เลือกไอคอน)

    // หมวดหมู่หนึ่งมีสินค้าหลายชิ้น
    public function products(): HasMany
    {
        return $this->hasMany(Product::class);
    }
}
