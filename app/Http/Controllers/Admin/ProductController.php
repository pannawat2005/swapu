<?php

namespace App\Http\Controllers\Admin;

use App\Enums\ProductStatus;
use App\Enums\ProductType;
use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Services\Notifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class ProductController extends Controller
{
    // สถานะที่ใช้กรองในหน้าแอดมิน: ค่าของ ProductStatus + "expired" (ว่างแต่หมดอายุ ไม่แสดงในตลาด)
    // "available" นับเฉพาะที่ยังไม่หมดอายุ เงื่อนไขเดียวกับตลาดและกราฟใน DashboardController
    public const EXPIRED = 'expired';

    public function index(Request $request): JsonResponse
    {
        $statuses = [...array_map(fn (ProductStatus $s) => $s->value, ProductStatus::cases()), self::EXPIRED];

        $filters = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'type' => ['nullable', Rule::enum(ProductType::class)],
            'status' => ['nullable', Rule::in($statuses)],
            'deleted' => ['nullable', Rule::in(['only', 'with'])],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ], [
            'status.in' => 'สถานะที่เลือกไม่ถูกต้อง',
        ]);

        $status = $filters['status'] ?? null;

        $products = Product::query()
            ->with(['owner:id,name,email', 'category:id,name', 'images'])
            ->when(($filters['deleted'] ?? null) === 'only', fn ($q) => $q->onlyTrashed())
            ->when(($filters['deleted'] ?? null) === 'with', fn ($q) => $q->withTrashed())
            ->when(! empty($filters['q']), function ($q) use ($filters) {
                $term = '%'.str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $filters['q']).'%';
                $q->whereRaw("title LIKE ? ESCAPE '!'", [$term]);
            })
            ->when(! empty($filters['type']), fn ($q) => $q->where('type', $filters['type']))
            ->when($status === ProductStatus::Available->value, fn ($q) => $q->where('status', $status)->live())
            ->when($status === self::EXPIRED, fn ($q) => self::scopeExpired($q))
            ->when($status && ! in_array($status, [ProductStatus::Available->value, self::EXPIRED], true), fn ($q) => $q->where('status', $status))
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
            'expires_at' => $p->expires_at,
            // หมดอายุ = ยังเปิดขายอยู่ (ว่าง) แต่เลยวันหมดอายุแล้ว จึงไม่แสดงในตลาด
            'is_expired' => $p->status === ProductStatus::Available && $p->isExpired(),
            'days_left' => $p->expires_at && ! $p->isExpired() ? (int) ceil(now()->diffInHours($p->expires_at, false) / 24) : null,
            'created_at' => $p->created_at,
            'deleted_at' => $p->deleted_at,
            'removed_reason' => $p->removed_reason,
        ]));
    }

    // ประกาศที่ "หมดอายุ": สถานะว่าง แต่ expires_at ผ่านมาแล้ว (ตรงข้ามกับ Product::scopeLive)
    public static function scopeExpired($query)
    {
        return $query->where('status', ProductStatus::Available->value)
            ->whereNotNull('expires_at')
            ->where('expires_at', '<=', now());
    }

    // ลบประกาศโดยผู้ดูแลระบบ: ต้องมีเหตุผล เก็บไว้ในประกาศ และแจ้งเจ้าของ (กู้คืนได้ภายหลัง)
    public function destroy(Request $request, Product $product, Notifier $notifier): JsonResponse
    {
        $data = $request->validate([
            'reason' => ['required', 'string', 'max:500'],
        ], [
            'reason.required' => 'กรุณาระบุเหตุผลที่ลบ (เจ้าของประกาศจะเห็นข้อความนี้)',
        ]);
        $reason = trim($data['reason']);

        $product->forceFill(['removed_reason' => $reason, 'removed_by' => $request->user()->id])->save();
        $product->delete();

        if ($product->user_id !== $request->user()->id) {
            $notifier->send(
                $product->user_id,
                'product_removed',
                "ประกาศ '{$product->title}' ถูกลบโดยผู้ดูแลระบบ",
                "เหตุผล: {$reason}",
                '/my-products',
            );
        }

        return response()->json(['message' => 'ลบประกาศแล้ว']);
    }

    // กู้คืนประกาศที่ถูกลบ (เผื่อลบผิด) ล้างเหตุผลที่ลบออกด้วย
    public function restore(int $id): JsonResponse
    {
        $product = Product::onlyTrashed()->findOrFail($id);
        $product->restore();
        $product->forceFill(['removed_reason' => null, 'removed_by' => null])->save();

        return response()->json(['message' => 'กู้คืนประกาศแล้ว']);
    }
}
