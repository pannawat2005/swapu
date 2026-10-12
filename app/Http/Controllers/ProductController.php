<?php

namespace App\Http\Controllers;

use App\Enums\ProductStatus;
use App\Enums\ProductType;
use App\Http\Requests\ProductRequest;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class ProductController extends Controller
{
    private const RELATIONS = ['category:id,name,slug', 'owner:id,name', 'images'];

    public function index(Request $request): AnonymousResourceCollection
    {
        return $this->listing($request, Product::query());
    }

    // ประกาศของฉัน (ทุกสถานะ)
    public function mine(Request $request): AnonymousResourceCollection
    {
        return $this->listing($request, $request->user()->products()->getQuery(), defaultStatus: false);
    }

    public function show(Product $product): ProductResource
    {
        return new ProductResource($product->load(self::RELATIONS));
    }

    public function store(ProductRequest $request): JsonResponse
    {
        $product = new Product($this->normalized($request->validated(), ProductType::from($request->input('type'))));
        $product->status = ProductStatus::Available;
        $product->user_id = $request->user()->id; // ห้ามรับจาก request
        $product->save();

        return (new ProductResource($product->load(self::RELATIONS)))
            ->response()
            ->setStatusCode(201);
    }

    public function update(ProductRequest $request, Product $product): ProductResource
    {
        Gate::authorize('update', $product);

        $type = ProductType::tryFrom($request->input('type', '')) ?? $product->type;
        $product->update($this->normalized($request->validated(), $type));

        return new ProductResource($product->load(self::RELATIONS));
    }

    public function destroy(Product $product): JsonResponse
    {
        Gate::authorize('delete', $product);

        $product->delete(); // soft delete ไฟล์รูปเก็บไว้เผื่อรีวิว/รายงานอ้างอิง

        return response()->json(['message' => 'ลบประกาศแล้ว']);
    }

    private function listing(Request $request, $query, bool $defaultStatus = true): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'category_id' => ['nullable', 'integer'],
            'type' => ['nullable', Rule::enum(ProductType::class)],
            'status' => ['nullable', Rule::enum(ProductStatus::class)],
            'sort' => ['nullable', Rule::in(['newest', 'price_asc', 'price_desc'])],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        $status = $filters['status'] ?? ($defaultStatus ? ProductStatus::Available->value : null);

        $products = $query
            ->with(self::RELATIONS)
            ->when(! empty($filters['q']), function ($q) use ($filters) {
                // escape ด้วย ! (ใช้ได้ทั้ง MySQL และ SQLite) เพื่อให้ % และ _ ที่ผู้ใช้พิมพ์เป็นตัวอักษรธรรมดา
                $term = '%' . str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $filters['q']) . '%';
                $q->where(fn ($w) => $w
                    ->whereRaw("title LIKE ? ESCAPE '!'", [$term])
                    ->orWhereRaw("description LIKE ? ESCAPE '!'", [$term]));
            })
            ->when(! empty($filters['category_id']), fn ($q) => $q->where('category_id', $filters['category_id']))
            ->when(! empty($filters['type']), fn ($q) => $q->where('type', $filters['type']))
            ->when($status, fn ($q) => $q->where('status', $status))
            ->when(
                ($filters['sort'] ?? 'newest') !== 'newest',
                fn ($q) => $q->orderByRaw('COALESCE(price, rent_price_per_day) ' . ($filters['sort'] === 'price_asc' ? 'asc' : 'desc')),
            )
            ->latest('id')
            ->paginate($filters['per_page'] ?? 12)
            ->withQueryString();

        return ProductResource::collection($products);
    }

    /** ล้างฟิลด์ราคาของอีกประเภทออก เพื่อไม่ให้ประกาศ "ขาย" มีค่าเช่าค้างอยู่ และกลับกัน */
    private function normalized(array $data, ProductType $type): array
    {
        if ($type === ProductType::Sale) {
            $data['rent_price_per_day'] = null;
            $data['deposit'] = 0;
        } else {
            $data['price'] = null;
            $data['deposit'] = $data['deposit'] ?? 0;
        }

        return $data;
    }
}
