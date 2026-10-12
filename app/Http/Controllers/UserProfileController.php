<?php

namespace App\Http\Controllers;

use App\Http\Resources\ProductResource;
use App\Models\Review;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class UserProfileController extends Controller
{
    // โปรไฟล์สาธารณะ: ชื่อ คะแนน และสินค้าที่ลงอยู่ (ไม่มีอีเมลและช่องทางติดต่อ)
    public function show(Request $request, User $user): JsonResponse
    {
        $this->ensureVisible($request, $user);

        $stats = Review::statsFor($user->id);
        $available = $user->products()->where('status', 'available');

        $products = (clone $available)
            ->with(['category:id,name,slug', 'owner:id,name', 'images'])
            ->withExists(['wishlistedBy as wishlisted' => fn ($q) => $q->whereKey($request->user()->id)])
            ->latest('id')
            ->limit(12)
            ->get();

        return response()->json([
            'id' => $user->id,
            'name' => $user->name,
            'member_since' => $user->created_at,
            'rating_avg' => $stats['avg'],
            'rating_count' => $stats['count'],
            'products_count' => $available->count(),
            'suspended' => $user->isSuspended(), // คนทั่วไปได้ 404 ก่อนถึงตรงนี้ จึงมีแต่แอดมินที่เห็นค่านี้
            'products' => ProductResource::collection($products)->resolve($request),
        ]);
    }

    public function reviews(Request $request, User $user): JsonResponse
    {
        $this->ensureVisible($request, $user);

        $reviews = Review::where('reviewee_id', $user->id)
            ->with(['reviewer:id,name', 'rental.product', 'product'])
            ->latest('id')
            ->paginate(10);

        return response()->json($reviews->through(function (Review $r) {
            // รีวิวการเช่าอ้าง rental รีวิวการขายอ้าง product ตรงๆ
            $product = $r->rental ? $r->rental->product : $r->product;
            $role = $r->rental
                ? ($r->reviewer_id === $r->rental->renter_id ? 'renter' : 'owner')
                : ($r->reviewer_id === $product->user_id ? 'seller' : 'buyer');

            return [
                'id' => $r->id,
                'rating' => $r->rating,
                'comment' => $r->comment,
                'created_at' => $r->created_at,
                'reviewer' => ['id' => $r->reviewer->id, 'name' => $r->reviewer->name],
                // บทบาทของผู้รีวิว: renter/owner (เช่า) หรือ buyer/seller (ขาย) ให้ผู้อ่านรู้บริบท
                'reviewer_role' => $role,
                'product' => ['id' => $product->id, 'title' => $product->title, 'deleted' => $product->trashed()],
            ];
        }));
    }

    private function ensureVisible(Request $request, User $user): void
    {
        abort_if($user->isSuspended() && ! $request->user()->isAdmin(), 404);
    }
}
