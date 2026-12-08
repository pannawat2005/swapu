<?php

// ============================================================================
// ไฟล์: swapu-api/app/Http/Controllers/WishlistController.php
// หน้าที่: API "ที่บันทึกไว้" (ปุ่มหัวใจ) — ดูรายการ, บันทึก, เอาออก
// เส้นทาง: GET /api/my/wishlist, PUT /api/products/{product}/wishlist, DELETE /api/products/{product}/wishlist
// ============================================================================

namespace App\Http\Controllers; // ที่อยู่ของคลาส

use App\Http\Resources\ProductResource; // ตัวแปลงสินค้าเป็น JSON
use App\Models\Product; // Model สินค้า
use Illuminate\Http\JsonResponse; // ชนิดผลลัพธ์ JSON
use Illuminate\Http\Request; // คำขอ HTTP
use Illuminate\Http\Resources\Json\AnonymousResourceCollection; // ชนิดผลลัพธ์แบบรายการ

class WishlistController extends Controller
{
    // GET /api/my/wishlist : สินค้าที่บันทึกไว้ (ล่าสุดก่อน หน้าละ 24)
    public function index(Request $request): AnonymousResourceCollection
    {
        $user = $request->user(); // ตัวเรา

        return ProductResource::collection(
            $user->wishlist()
                ->with(['category:id,name,slug', 'owner:id,name', 'images']) // โหลดหมวด เจ้าของ รูป
                ->withExists(['wishlistedBy as wishlisted' => fn ($q) => $q->whereKey($user->id)]) // ใส่ wishlisted = true
                ->orderByDesc('wishlists.created_at') // บันทึกล่าสุดก่อน
                ->paginate(24) // แบ่งหน้า
        );
    }

    // บันทึกซ้ำกี่ครั้งก็ได้ผลเท่าเดิม
    public function store(Request $request, Product $product): JsonResponse
    {
        $request->user()->wishlist()->syncWithoutDetaching([$product->id]); // เพิ่ม (มีแล้วไม่ซ้ำ)

        return response()->json(['wishlisted' => true]);
    }

    // เอาออกจากที่บันทึกไว้
    public function destroy(Request $request, Product $product): JsonResponse
    {
        $request->user()->wishlist()->detach($product->id); // ลบความสัมพันธ์

        return response()->json(['wishlisted' => false]);
    }
}
