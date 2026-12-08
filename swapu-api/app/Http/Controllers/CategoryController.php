<?php

// ============================================================================
// ไฟล์: swapu-api/app/Http/Controllers/CategoryController.php
// หน้าที่: API รายการหมวดหมู่สินค้า (ใช้ในหน้าแรกและฟอร์มลงขาย)
// เส้นทาง: GET /api/categories
// ============================================================================

namespace App\Http\Controllers; // ที่อยู่ของคลาส

use App\Models\Category; // Model หมวดหมู่
use Illuminate\Http\JsonResponse; // ชนิดผลลัพธ์ JSON

class CategoryController extends Controller
{
    // GET /api/categories : คืนหมวดหมู่ทั้งหมด เรียงตามชื่อ (เฉพาะ id, name, slug)
    public function index(): JsonResponse
    {
        return response()->json(Category::orderBy('name')->get(['id', 'name', 'slug']));
    }
}
