<?php

namespace App\Http\Controllers;

use App\Enums\ProductStatus;
use App\Enums\ProductType;
use App\Http\Requests\ProductRequest;
use App\Http\Resources\ProductDetailResource;
use App\Http\Resources\ProductResource;
use App\Models\Product;
use App\Models\User;
use App\Services\CreditService;
use App\Services\InsufficientCredits;
use App\Services\RentalService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class ProductController extends Controller
{
    private const RELATED_LIMIT = 8;

    private const RELATIONS = ['category:id,name,slug', 'owner:id,name', 'images'];

    public function __construct(private CreditService $credits) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        // ตลาดแสดงเฉพาะประกาศที่ยังไม่หมดอายุ และไม่ใช่ของบัญชีที่ถูกระงับ
        return $this->listing(
            $request,
            Product::query()->live()->whereHas('owner', fn ($q) => $q->whereNull('suspended_at')),
        );
    }

    // สินค้าอื่นของผู้ขายคนเดียวกัน + สินค้าคล้ายกัน (หมวดเดียวกัน) แสดงท้ายหน้ารายละเอียด
    // กติกาการมองเห็นเท่าตลาด: ยังไม่หมดอายุ ว่างอยู่ และเจ้าของไม่ถูกระงับ ไม่รวมชิ้นที่กำลังดู
    public function related(Request $request, Product $product): JsonResponse
    {
        $visible = fn () => Product::query()->live()
            ->where('status', ProductStatus::Available->value)
            ->whereKeyNot($product->id)
            ->whereHas('owner', fn ($q) => $q->whereNull('suspended_at'))
            ->with(self::RELATIONS)
            ->withExists(['wishlistedBy as wishlisted' => fn ($q) => $q->whereKey($request->user()->id)])
            ->latest('id')
            ->limit(self::RELATED_LIMIT);

        return response()->json([
            'seller' => ProductResource::collection($visible()->where('user_id', $product->user_id)->get()),
            'similar' => ProductResource::collection(
                $visible()->where('category_id', $product->category_id)->where('user_id', '!=', $product->user_id)->get()
            ),
        ]);
    }

    // ประกาศของฉัน (ทุกสถานะ)
    public function mine(Request $request): AnonymousResourceCollection
    {
        // หน้า "ประกาศของฉัน" แสดงจำนวนห้องแชทของแต่ละประกาศด้วย
        $query = $request->user()->products()->getQuery()->withCount('conversations as chat_count');

        return $this->listing($request, $query, defaultStatus: false);
    }

    public function show(Request $request, Product $product): ProductDetailResource
    {
        // ต้องโหลด contact ของเจ้าของ (ProductDetailResource ตัดสินเองว่าให้ใครเห็น)
        $product->load(['category:id,name,slug', 'owner:id,name,contact', 'images']);
        $this->countView($product, $request->user());

        return new ProductDetailResource($this->withWishlisted($product, $request->user()));
    }

    // ลงประกาศ: หักเครดิตตามมูลค่าสินค้า (ไม่พอ = 402 และไม่สร้างประกาศ) ประกาศมีอายุตาม config swapu.listing_days
    public function store(ProductRequest $request): JsonResponse
    {
        $user = $request->user();
        $data = $this->normalized($request->validated(), ProductType::from($request->input('type')));
        $cost = $this->credits->costFor(
            ProductType::from($request->input('type')),
            $data['price'] ?? null,
            $data['rent_price_per_day'] ?? null,
            $data['deposit'] ?? 0,
            $data['item_value'] ?? null,
        );

        try {
            $product = DB::transaction(function () use ($user, $data, $cost) {
                $product = new Product($data);
                $product->status = ProductStatus::Available;
                $product->user_id = $user->id; // ห้ามรับจาก request
                $product->expires_at = now()->addDays(config('swapu.listing_days'));
                $product->credits_paid = $user->isAdmin() ? 0 : $cost;
                $product->save();

                $this->credits->spend($user, $cost, 'listing', [
                    'product_id' => $product->id,
                    'note' => 'ลงประกาศ: '.$product->title,
                ]);

                return $product;
            });
        } catch (InsufficientCredits $e) {
            return $this->insufficient($e);
        }

        $product->load(self::RELATIONS);

        return (new ProductResource($this->withWishlisted($product, $user)))
            ->response()
            ->setStatusCode(201);
    }

    public function update(ProductRequest $request, Product $product): JsonResponse|ProductResource
    {
        Gate::authorize('update', $product);

        $type = ProductType::tryFrom($request->input('type', '')) ?? $product->type;

        try {
            DB::transaction(function () use ($request, $product, $type) {
                $product->update($this->normalized($request->validated(), $type));

                // แก้ราคา/ประเภทให้มูลค่าสูงขึ้น = ต้องจ่ายส่วนต่างของเครดิต (กันลงถูกๆ แล้วแก้เป็นราคาแพง)
                // คิดเฉพาะกรณีเจ้าของแก้เอง และไม่คืนเครดิตถ้าแก้ให้ถูกลง
                if ($request->user()->id === $product->user_id) {
                    $newCost = $this->credits->costForProduct($product);
                    if ($newCost > $product->credits_paid) {
                        $this->credits->spend($request->user(), $newCost - $product->credits_paid, 'upgrade', [
                            'product_id' => $product->id,
                            'note' => 'ปรับราคา/ประเภท: '.$product->title,
                        ]);
                        $product->forceFill(['credits_paid' => $newCost])->save();
                    }
                }
            });
        } catch (InsufficientCredits $e) {
            return $this->insufficient($e, 'แก้ราคานี้ต้องเพิ่มเครดิต');
        }

        // เปลี่ยนสถานะกลับเป็นไม่ปิด = ยกเลิกการขาย ผู้ซื้อและวันที่ขายที่บันทึกไว้ต้องถูกล้าง
        if ($request->has('status') && $product->status !== ProductStatus::Closed && ($product->buyer_id !== null || $product->sold_at !== null)) {
            $product->forceFill(['buyer_id' => null, 'sold_at' => null])->save();
        }
        // ปิดการขายเองจากหน้าประกาศ (ไม่ได้ระบุผู้ซื้อ): บันทึกวันที่ขายไว้ให้ประวัติการขาย
        if ($product->type === ProductType::Sale && $product->status === ProductStatus::Closed && $product->sold_at === null) {
            $product->forceFill(['sold_at' => now()])->save();
        }

        $product->load(self::RELATIONS);

        return new ProductResource($this->withWishlisted($product, $request->user()));
    }

    // ต่ออายุประกาศอีกรอบ: ใช้เครดิตเท่าอัตราปัจจุบัน ต่อจากวันหมดอายุเดิม (ถ้ายังไม่หมด) หรือนับจากวันนี้ (ถ้าหมดแล้ว)
    public function renew(Request $request, Product $product): JsonResponse|ProductResource
    {
        Gate::authorize('update', $product);

        if ($product->status === ProductStatus::Closed) {
            return response()->json(['message' => 'ประกาศที่ปิดแล้ว (ขายแล้ว/ปล่อยเช่าแล้ว) ต่ออายุไม่ได้'], 422);
        }

        $cost = $this->credits->costForProduct($product);

        try {
            DB::transaction(function () use ($request, $product, $cost) {
                $this->credits->spend($request->user(), $cost, 'renewal', [
                    'product_id' => $product->id,
                    'note' => 'ต่ออายุ: '.$product->title,
                ]);

                $from = $product->expires_at && $product->expires_at->isFuture() ? $product->expires_at : now();
                $product->forceFill([
                    'expires_at' => $from->copy()->addDays(config('swapu.listing_days')),
                    'credits_paid' => $request->user()->isAdmin() ? 0 : $cost,
                ])->save();
            });
        } catch (InsufficientCredits $e) {
            return $this->insufficient($e);
        }

        $product->load(self::RELATIONS);

        return new ProductResource($this->withWishlisted($product, $request->user()));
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
            'new_today' => ['nullable', 'boolean'],
        ]);

        $status = $filters['status'] ?? ($defaultStatus ? ProductStatus::Available->value : null);
        $userId = $request->user()->id;

        $products = $query
            ->with(self::RELATIONS)
            ->withExists(['wishlistedBy as wishlisted' => fn ($q) => $q->whereKey($userId)])
            ->when(! empty($filters['q']), function ($q) use ($filters) {
                // escape ด้วย ! (ใช้ได้ทั้ง MySQL และ SQLite) เพื่อให้ % และ _ ที่ผู้ใช้พิมพ์เป็นตัวอักษรธรรมดา
                $term = '%'.str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $filters['q']).'%';
                $q->where(fn ($w) => $w
                    ->whereRaw("title LIKE ? ESCAPE '!'", [$term])
                    ->orWhereRaw("description LIKE ? ESCAPE '!'", [$term]));
            })
            ->when(! empty($filters['category_id']), fn ($q) => $q->where('category_id', $filters['category_id']))
            ->when(! empty($filters['type']), fn ($q) => $q->where('type', $filters['type']))
            ->when($status, fn ($q) => $q->where('status', $status))
            // ลงใหม่วันนี้ = ตั้งแต่เที่ยงคืนตามเวลาไทย (แปลงกลับเป็น timezone ของแอปก่อนเทียบกับฐานข้อมูล)
            ->when($request->boolean('new_today'), fn ($q) => $q->where(
                'created_at', '>=', Carbon::now(RentalService::TIMEZONE)->startOfDay()->setTimezone(config('app.timezone'))
            ))
            ->when(
                ($filters['sort'] ?? 'newest') !== 'newest',
                fn ($q) => $q->orderByRaw('COALESCE(price, rent_price_per_day) '.($filters['sort'] === 'price_asc' ? 'asc' : 'desc')),
            )
            ->latest('id')
            ->paginate($filters['per_page'] ?? 12)
            ->withQueryString();

        return ProductResource::collection($products);
    }

    // นับผู้เข้าชม: คนละครั้งต่อวัน (เวลาไทย) ไม่นับเจ้าของและแอดมิน
    // เพิ่มตรงในตารางเพื่อไม่ให้ updated_at ของประกาศเปลี่ยน
    private function countView(Product $product, User $viewer): void
    {
        if ($viewer->id === $product->user_id || $viewer->isAdmin()) {
            return;
        }
        $day = Carbon::now(RentalService::TIMEZONE)->format('Ymd');
        if (Cache::add("product-view:{$product->id}:{$viewer->id}:{$day}", true, now()->addDay())) {
            DB::table('products')->where('id', $product->id)->increment('view_count');
        }
    }

    private function insufficient(InsufficientCredits $e, ?string $prefix = null): JsonResponse
    {
        return response()->json([
            'message' => ($prefix ? $prefix.': ' : '').$e->getMessage(),
            'code' => 'insufficient_credits',
            'required' => $e->required,
            'balance' => $e->balance,
        ], 402);
    }

    private function withWishlisted(Product $product, User $user): Product
    {
        return $product->loadExists(['wishlistedBy as wishlisted' => fn ($q) => $q->whereKey($user->id)]);
    }

    /** ล้างฟิลด์ราคาของอีกประเภทออก เพื่อไม่ให้ประกาศ "ขาย" มีค่าเช่าค้างอยู่ และกลับกัน */
    private function normalized(array $data, ProductType $type): array
    {
        if ($type === ProductType::Sale) {
            $data['rent_price_per_day'] = null;
            $data['deposit'] = 0;
            $data['item_value'] = null; // มูลค่าสินค้าใช้เฉพาะของให้เช่า
        } else {
            $data['price'] = null;
            $data['deposit'] = $data['deposit'] ?? 0;
        }

        return $data;
    }
}
