<?php

namespace App\Http\Controllers;

use App\Enums\ProductStatus;
use App\Enums\ProductType;
use App\Enums\RentalStatus;
use App\Models\Product;
use App\Models\Rental;
use App\Models\Review;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ReviewController extends Controller
{
    // ให้คะแนนอีกฝ่ายหลังรายการเช่า "คืนของแล้ว" (ส่งแล้วแก้ไม่ได้ ลบได้เฉพาะแอดมิน)
    public function store(Request $request, Rental $rental): JsonResponse
    {
        $user = $request->user();
        $rental->load('product');

        $isRenter = $user->id === $rental->renter_id;
        $isOwner = $user->id === $rental->product->user_id;
        abort_unless($isRenter || $isOwner, 403, 'คุณไม่ได้เกี่ยวข้องกับรายการเช่านี้');

        if ($rental->status !== RentalStatus::Returned) {
            return response()->json(['message' => 'รีวิวได้หลังคืนของแล้วเท่านั้น'], 422);
        }

        $data = $this->validated($request);

        $duplicate = response()->json(['message' => 'คุณรีวิวรายการนี้ไปแล้ว'], 422);
        if (Review::where('rental_id', $rental->id)->where('reviewer_id', $user->id)->exists()) {
            return $duplicate;
        }

        try {
            $review = Review::create([
                'rental_id' => $rental->id,
                'reviewer_id' => $user->id,
                'reviewee_id' => $isRenter ? $rental->product->user_id : $rental->renter_id,
                'rating' => $data['rating'],
                'comment' => isset($data['comment']) ? (trim($data['comment']) ?: null) : null,
            ]);
        } catch (UniqueConstraintViolationException) {
            return $duplicate; // กดส่งซ้ำพร้อมกัน
        }

        return response()->json(['id' => $review->id, 'rating' => $review->rating, 'comment' => $review->comment], 201);
    }

    // รีวิวการขาย: ทำได้หลังผู้ขายกด "ขายให้คนนี้" (สินค้าปิดและมีผู้ซื้อ) ผู้ซื้อกับผู้ขายให้คะแนนกันคนละครั้ง
    public function storeForProduct(Request $request, Product $product): JsonResponse
    {
        $user = $request->user();

        $isSeller = $user->id === $product->user_id;
        $isBuyer = $product->buyer_id !== null && $user->id === $product->buyer_id;
        abort_unless($isSeller || $isBuyer, 403, 'คุณไม่ได้เกี่ยวข้องกับการซื้อขายนี้');

        if ($product->type !== ProductType::Sale || $product->status !== ProductStatus::Closed || $product->buyer_id === null) {
            return response()->json(['message' => 'รีวิวการขายได้หลังผู้ขายยืนยันขายให้ผู้ซื้อแล้วเท่านั้น'], 422);
        }

        $data = $this->validated($request);

        $duplicate = response()->json(['message' => 'คุณรีวิวรายการนี้ไปแล้ว'], 422);
        if (Review::where('product_id', $product->id)->where('reviewer_id', $user->id)->exists()) {
            return $duplicate;
        }

        try {
            $review = Review::create([
                'product_id' => $product->id,
                'reviewer_id' => $user->id,
                'reviewee_id' => $isSeller ? $product->buyer_id : $product->user_id,
                'rating' => $data['rating'],
                'comment' => isset($data['comment']) ? (trim($data['comment']) ?: null) : null,
            ]);
        } catch (UniqueConstraintViolationException) {
            return $duplicate;
        }

        return response()->json(['id' => $review->id, 'rating' => $review->rating, 'comment' => $review->comment], 201);
    }

    private function validated(Request $request): array
    {
        return $request->validate([
            'rating' => ['required', 'integer', 'between:1,5'],
            'comment' => ['nullable', 'string', 'max:500'],
        ], [
            'rating.required' => 'กรุณาเลือกคะแนน',
            'rating.integer' => 'คะแนนไม่ถูกต้อง',
            'rating.between' => 'คะแนนต้องอยู่ระหว่าง 1-5 ดาว',
            'comment.max' => 'ข้อความรีวิวต้องไม่เกิน :max ตัวอักษร',
        ]);
    }
}
