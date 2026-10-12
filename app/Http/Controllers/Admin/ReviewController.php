<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Review;
use Illuminate\Http\JsonResponse;

class ReviewController extends Controller
{
    // ลบรีวิวที่ไม่เหมาะสม (ผู้ใช้แก้หรือลบรีวิวตัวเองไม่ได้)
    public function destroy(Review $review): JsonResponse
    {
        $review->delete();

        return response()->json(['message' => 'ลบรีวิวแล้ว']);
    }
}
