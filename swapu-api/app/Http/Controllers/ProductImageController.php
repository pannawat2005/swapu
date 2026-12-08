<?php

// ============================================================================
// ไฟล์: swapu-api/app/Http/Controllers/ProductImageController.php
// หน้าที่: API อัปโหลด/ลบรูปสินค้า (ฟอร์ม /products/new และ /products/:id/edit) สูงสุด 5 รูป รูปละไม่เกิน 5 MB
// เส้นทาง: POST /api/products/{product}/images, DELETE /api/products/{product}/images/{image}
// ============================================================================

namespace App\Http\Controllers; // ที่อยู่ของคลาส

use App\Http\Resources\ProductResource; // ตัวแปลงสินค้าเป็น JSON
use App\Models\Product; // Model สินค้า
use App\Models\ProductImage; // Model รูป
use Illuminate\Http\JsonResponse; // ชนิดผลลัพธ์ JSON
use Illuminate\Http\Request; // คำขอ HTTP
use Illuminate\Support\Facades\Gate; // ตรวจสิทธิ์ (ProductPolicy)
use Illuminate\Support\Facades\Storage; // จัดการไฟล์

class ProductImageController extends Controller
{
    private const MAX_IMAGES = 5; // รูปสูงสุดต่อสินค้า (ตรงกับหน้าเว็บ ProductFormPage.jsx)

    // อัปโหลดรูป
    public function store(Request $request, Product $product): JsonResponse
    {
        Gate::authorize('update', $product); // ต้องเป็นเจ้าของหรือแอดมิน

        // ตรวจไฟล์
        $request->validate([
            'images' => ['required', 'array', 'min:1', 'max:' . self::MAX_IMAGES], // 1-5 ไฟล์
            'images.*' => ['image', 'mimes:jpg,jpeg,png,webp', 'max:5120'], // รูป jpg/png/webp ไม่เกิน 5 MB
        ], [
            // ข้อความ error ภาษาไทย
            'images.required' => 'กรุณาเลือกรูปภาพ',
            'images.max' => 'แนบรูปได้สูงสุด ' . self::MAX_IMAGES . ' รูปต่อประกาศ',
            'images.*.image' => 'ไฟล์ต้องเป็นรูปภาพ',
            'images.*.mimes' => 'รองรับเฉพาะไฟล์ JPG, PNG, WebP',
            'images.*.max' => 'รูปแต่ละรูปต้องไม่เกิน 5 MB',
            'images.*.uploaded' => 'อัปโหลดรูปไม่สำเร็จ ไฟล์อาจใหญ่เกินที่เซิร์ฟเวอร์กำหนด',
        ]);

        $existing = $product->images()->count(); // รูปที่มีอยู่แล้ว
        // รวมแล้วเกิน 5 รูป
        if ($existing + count($request->file('images')) > self::MAX_IMAGES) {
            return response()->json([
                'message' => 'แนบรูปได้สูงสุด ' . self::MAX_IMAGES . ' รูปต่อประกาศ',
            ], 422);
        }

        $position = (int) $product->images()->max('position'); // ลำดับรูปล่าสุด
        // บันทึกทีละไฟล์
        foreach ($request->file('images') as $file) {
            $product->images()->create([
                'path' => $file->store('products', 'public'), // เก็บไฟล์ที่ storage/app/public/products
                'position' => ++$position, // ลำดับถัดไป
            ]);
        }

        // ตอบกลับด้วยข้อมูลสินค้าล่าสุด (201 = สร้างแล้ว)
        return (new ProductResource($product->load(['category:id,name,slug', 'owner:id,name', 'images'])))
            ->response()
            ->setStatusCode(201);
    }

    // ลบรูป
    public function destroy(Product $product, ProductImage $image): JsonResponse
    {
        Gate::authorize('update', $product); // ต้องเป็นเจ้าของหรือแอดมิน

        Storage::disk('public')->delete($image->path); // ลบไฟล์
        $image->delete(); // ลบแถวในฐานข้อมูล

        return response()->json(['message' => 'ลบรูปแล้ว']);
    }
}
