<?php

namespace App\Http\Controllers;

use App\Http\Resources\ProductResource;
use App\Models\Product;
use App\Models\ProductImage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;

class ProductImageController extends Controller
{
    private const MAX_IMAGES = 5;

    public function store(Request $request, Product $product): JsonResponse
    {
        Gate::authorize('update', $product);

        $request->validate([
            'images' => ['required', 'array', 'min:1', 'max:' . self::MAX_IMAGES],
            'images.*' => ['image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ], [
            'images.required' => 'กรุณาเลือกรูปภาพ',
            'images.max' => 'แนบรูปได้สูงสุด ' . self::MAX_IMAGES . ' รูปต่อประกาศ',
            'images.*.image' => 'ไฟล์ต้องเป็นรูปภาพ',
            'images.*.mimes' => 'รองรับเฉพาะไฟล์ JPG, PNG, WebP',
            'images.*.max' => 'รูปแต่ละรูปต้องไม่เกิน 5 MB',
            'images.*.uploaded' => 'อัปโหลดรูปไม่สำเร็จ ไฟล์อาจใหญ่เกินที่เซิร์ฟเวอร์กำหนด',
        ]);

        $existing = $product->images()->count();
        if ($existing + count($request->file('images')) > self::MAX_IMAGES) {
            return response()->json([
                'message' => 'แนบรูปได้สูงสุด ' . self::MAX_IMAGES . ' รูปต่อประกาศ',
            ], 422);
        }

        $position = (int) $product->images()->max('position');
        foreach ($request->file('images') as $file) {
            $product->images()->create([
                'path' => $file->store('products', 'public'),
                'position' => ++$position,
            ]);
        }

        return (new ProductResource($product->load(['category:id,name,slug', 'owner:id,name', 'images'])))
            ->response()
            ->setStatusCode(201);
    }

    public function destroy(Product $product, ProductImage $image): JsonResponse
    {
        Gate::authorize('update', $product);

        Storage::disk('public')->delete($image->path);
        $image->delete();

        return response()->json(['message' => 'ลบรูปแล้ว']);
    }
}
