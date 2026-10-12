<?php

namespace App\Http\Controllers\Admin;

use App\Enums\ProductStatus;
use App\Enums\ProductType;
use App\Http\Controllers\Controller;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class ProductController extends Controller
{
    // ทุกประกาศ ทุกสถานะ (deleted=only ดูเฉพาะที่ถูกลบ, deleted=with ดูรวม)
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'type' => ['nullable', Rule::enum(ProductType::class)],
            'status' => ['nullable', Rule::enum(ProductStatus::class)],
            'deleted' => ['nullable', Rule::in(['only', 'with'])],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $products = Product::query()
            ->with(['owner:id,name,email', 'category:id,name', 'images'])
            ->when(($filters['deleted'] ?? null) === 'only', fn ($q) => $q->onlyTrashed())
            ->when(($filters['deleted'] ?? null) === 'with', fn ($q) => $q->withTrashed())
            ->when(! empty($filters['q']), function ($q) use ($filters) {
                $term = '%' . str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $filters['q']) . '%';
                $q->whereRaw("title LIKE ? ESCAPE '!'", [$term]);
            })
            ->when(! empty($filters['type']), fn ($q) => $q->where('type', $filters['type']))
            ->when(! empty($filters['status']), fn ($q) => $q->where('status', $filters['status']))
            ->latest('id')
            ->paginate($filters['per_page'] ?? 20)
            ->withQueryString();

        return response()->json($products->through(fn (Product $p) => [
            'id' => $p->id,
            'title' => $p->title,
            'type' => $p->type->value,
            'status' => $p->status->value,
            'price' => $p->price,
            'rent_price_per_day' => $p->rent_price_per_day,
            'owner' => ['id' => $p->owner->id, 'name' => $p->owner->name, 'email' => $p->owner->email],
            'category' => $p->category?->name,
            'image' => ($image = $p->images->first()) ? Storage::disk('public')->url($image->path) : null,
            'created_at' => $p->created_at,
            'deleted_at' => $p->deleted_at,
        ]));
    }

    // กู้คืนประกาศที่ถูกลบ (เผื่อลบผิด)
    public function restore(int $id): JsonResponse
    {
        $product = Product::onlyTrashed()->findOrFail($id);
        $product->restore();

        return response()->json(['message' => 'กู้คืนประกาศแล้ว']);
    }
}
