<?php

// ============================================================================
// ไฟล์: swapu-api/app/Http/Controllers/UserProfileController.php
// หน้าที่: API โปรไฟล์สาธารณะของผู้ใช้ (หน้า /users/:id) — ข้อมูล+คะแนน+สินค้า และรายการรีวิว
// เส้นทาง: GET /api/users/{user}, GET /api/users/{user}/reviews
// ============================================================================

namespace App\Http\Controllers; // ที่อยู่ของคลาส

use App\Http\Resources\ProductResource; // ตัวแปลงสินค้าเป็น JSON
use App\Models\Review; // Model รีวิว
use App\Models\User; // Model ผู้ใช้
use Illuminate\Http\JsonResponse; // ชนิดผลลัพธ์ JSON
use Illuminate\Http\Request; // คำขอ HTTP

class UserProfileController extends Controller
{
    // โปรไฟล์สาธารณะ: ชื่อ คะแนน และสินค้าที่ลงอยู่ (ไม่มีอีเมลและช่องทางติดต่อ)
    public function show(Request $request, User $user): JsonResponse
    {
        $this->ensureVisible($request, $user); // ถูกระงับ: คนทั่วไปเห็นเป็น 404

        $stats = Review::statsFor($user->id); // คะแนนเฉลี่ย + จำนวนรีวิว
        $available = $user->products()->where('status', 'available'); // สินค้าที่ยังว่าง

        // สินค้าล่าสุด 12 ชิ้น
        $products = (clone $available)
            ->with(['category:id,name,slug', 'owner:id,name', 'images']) // โหลดหมวด เจ้าของ รูป
            ->withExists(['wishlistedBy as wishlisted' => fn ($q) => $q->whereKey($request->user()->id)]) // เราบันทึกไว้ไหม
            ->latest('id')
            ->limit(12)
            ->get();

        return response()->json([
            'id' => $user->id, // รหัส
            'name' => $user->name, // ชื่อ
            'member_since' => $user->created_at, // วันที่สมัคร
            'rating_avg' => $stats['avg'], // คะแนนเฉลี่ย
            'rating_count' => $stats['count'], // จำนวนรีวิว
            'products_count' => $available->count(), // จำนวนสินค้าที่ว่าง
            'suspended' => $user->isSuspended(), // คนทั่วไปได้ 404 ก่อนถึงตรงนี้ จึงมีแต่แอดมินที่เห็นค่านี้
            'products' => ProductResource::collection($products)->resolve($request), // รายการสินค้า
        ]);
    }

    // รีวิวที่ผู้ใช้คนนี้ได้รับ (หน้าละ 10)
    public function reviews(Request $request, User $user): JsonResponse
    {
        $this->ensureVisible($request, $user);

        $reviews = Review::where('reviewee_id', $user->id) // รีวิวที่คนนี้ได้รับ
            ->with(['reviewer:id,name', 'rental.product', 'product']) // โหลดผู้รีวิวและสินค้า
            ->latest('id') // ใหม่ก่อน
            ->paginate(10);

        // แปลงแต่ละรีวิว
        return response()->json($reviews->through(function (Review $r) {
            // รีวิวการเช่าอ้าง rental รีวิวการขายอ้าง product ตรงๆ
            $product = $r->rental ? $r->rental->product : $r->product;
            // บทบาทของผู้รีวิว
            $role = $r->rental
                ? ($r->reviewer_id === $r->rental->renter_id ? 'renter' : 'owner')
                : ($r->reviewer_id === $product->user_id ? 'seller' : 'buyer');

            return [
                'id' => $r->id,
                'rating' => $r->rating, // คะแนน
                'comment' => $r->comment, // ข้อความ
                'created_at' => $r->created_at,
                'reviewer' => ['id' => $r->reviewer->id, 'name' => $r->reviewer->name], // ผู้รีวิว
                // บทบาทของผู้รีวิว: renter/owner (เช่า) หรือ buyer/seller (ขาย) ให้ผู้อ่านรู้บริบท
                'reviewer_role' => $role,
                'product' => ['id' => $product->id, 'title' => $product->title, 'deleted' => $product->trashed()], // สินค้า
            ];
        }));
    }

    // ผู้ใช้ที่ถูกระงับ: เฉพาะแอดมินเห็น คนอื่นได้ 404
    private function ensureVisible(Request $request, User $user): void
    {
        abort_if($user->isSuspended() && ! $request->user()->isAdmin(), 404);
    }
}
