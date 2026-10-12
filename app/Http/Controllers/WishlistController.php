<?php

namespace App\Http\Controllers;

use App\Http\Resources\ProductResource;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class WishlistController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $user = $request->user();

        return ProductResource::collection(
            $user->wishlist()
                ->with(['category:id,name,slug', 'owner:id,name', 'images'])
                ->withExists(['wishlistedBy as wishlisted' => fn ($q) => $q->whereKey($user->id)])
                ->orderByDesc('wishlists.created_at')
                ->paginate(24)
        );
    }

    // บันทึกซ้ำกี่ครั้งก็ได้ผลเท่าเดิม
    public function store(Request $request, Product $product): JsonResponse
    {
        $request->user()->wishlist()->syncWithoutDetaching([$product->id]);

        return response()->json(['wishlisted' => true]);
    }

    public function destroy(Request $request, Product $product): JsonResponse
    {
        $request->user()->wishlist()->detach($product->id);

        return response()->json(['wishlisted' => false]);
    }
}
