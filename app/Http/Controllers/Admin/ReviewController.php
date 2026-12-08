<?php

// ============================================================================
// ไฟล์: swapu-api/app/Http/Controllers/Admin/ReviewController.php
// หน้าที่: API แอดมินลบรีวิวที่ไม่เหมาะสม (ปุ่ม "ลบรีวิว" ในหน้า /users/:id เมื่อเป็นแอดมิน)
// เส้นทาง: DELETE /api/admin/reviews/{review}
// ============================================================================

namespace App\Http\Controllers\Admin; // ที่อยู่ของคลาส

use App\Http\Controllers\Controller; // คลาสแม่
use App\Models\Review; // Model รีวิว
use Illuminate\Http\JsonResponse; // ชนิดผลลัพธ์ JSON

class ReviewController extends Controller
{
    // ลบรีวิวที่ไม่เหมาะสม (ผู้ใช้แก้หรือลบรีวิวตัวเองไม่ได้)
    public function destroy(Review $review): JsonResponse
    {
        $review->delete(); // ลบออกจากฐานข้อมูล

        return response()->json(['message' => 'ลบรีวิวแล้ว']); // ตอบกลับ
    }
}
