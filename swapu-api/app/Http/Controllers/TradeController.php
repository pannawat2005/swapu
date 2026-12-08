<?php

// ============================================================================
// ไฟล์: swapu-api/app/Http/Controllers/TradeController.php
// หน้าที่: API "ประวัติการซื้อขาย" (หน้า /orders) — ของที่ฉันซื้อ และของที่ฉันขาย
//         ของขายที่ปิดแล้ว ผู้ซื้อ = products.buyer_id (บันทึกเมื่อผู้ขายกด "ขายให้คนนี้")
// เส้นทาง: GET /api/my/purchases, GET /api/my/sales
// ============================================================================

namespace App\Http\Controllers; // ที่อยู่ของคลาส

use App\Enums\ProductStatus; // enum สถานะสินค้า
use App\Enums\ProductType; // enum ประเภทสินค้า
use App\Models\Conversation; // Model ห้องแชท
use App\Models\Product; // Model สินค้า
use App\Models\Review; // Model รีวิว
use App\Models\User; // Model ผู้ใช้
use Illuminate\Database\Eloquent\Builder; // ตัวสร้าง query
use Illuminate\Http\JsonResponse; // ชนิดผลลัพธ์ JSON
use Illuminate\Http\Request; // คำขอ HTTP
use Illuminate\Support\Facades\Storage; // สร้าง URL รูป

class TradeController extends Controller
{
    // ของที่ฉันซื้อ (ผู้ขายยืนยันขายให้ฉันแล้ว) ล่าสุดก่อน
    public function purchases(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = $this->soldProducts()->where('buyer_id', $user->id);

        return response()->json($this->page($request, $query, $user, asSeller: false));
    }

    // ของที่ฉันขาย (รวมที่ปิดการขายเองโดยไม่ได้ระบุผู้ซื้อ) พร้อมสรุปจำนวนและยอดรวม
    public function sales(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = $this->soldProducts()->where('user_id', $user->id);

        $summary = [
            'count' => (clone $query)->count(), // จำนวนชิ้นที่ขาย
            'total' => (int) (clone $query)->sum('price'), // ยอดรวม (ราคาในประกาศ)
        ];

        return response()->json($this->page($request, $query, $user, asSeller: true) + ['summary' => $summary]);
    }

    // ของขายที่ปิดการขายแล้ว (รวมประกาศที่ถูกลบภายหลัง เพื่อให้ประวัติไม่หาย)
    private function soldProducts(): Builder
    {
        return Product::withTrashed()
            ->where('type', ProductType::Sale->value)
            ->where('status', ProductStatus::Closed->value);
    }

    // แบ่งหน้า (หน้าละ 20) และแปลงแต่ละแถวเป็นข้อมูลที่หน้าเว็บใช้
    private function page(Request $request, Builder $query, User $viewer, bool $asSeller): array
    {
        $page = $query->with(['images', 'owner:id,name', 'buyer:id,name'])
            ->orderByDesc('sold_at')
            ->orderByDesc('id')
            ->paginate(20);

        $ids = $page->getCollection()->modelKeys(); // id สินค้าในหน้านี้
        // รีวิวที่ฉันให้ไปแล้ว (รีวิวการขาย)
        $myReviews = Review::whereIn('product_id', $ids)->where('reviewer_id', $viewer->id)->get()->keyBy('product_id');
        // ห้องแชทของแต่ละรายการ (สินค้า + ผู้ซื้อ)
        $rooms = Conversation::whereIn('product_id', $ids)->get(['id', 'product_id', 'buyer_id']);

        $page->getCollection()->transform(function (Product $p) use ($asSeller, $myReviews, $rooms) {
            $image = $p->images->first(); // รูปแรก
            $other = $asSeller ? $p->buyer : $p->owner; // อีกฝ่าย (ผู้ซื้อ หรือ ผู้ขาย)
            $buyerId = $p->buyer_id;
            $room = $buyerId ? $rooms->first(fn ($c) => $c->product_id === $p->id && $c->buyer_id === $buyerId) : null;
            $mine = $myReviews->get($p->id); // รีวิวที่ฉันให้

            return [
                'id' => $p->id,
                'title' => $p->title,
                'price' => $p->price,
                'image' => $image ? Storage::disk('public')->url($image->path) : null,
                'deleted' => $p->trashed(), // ประกาศถูกลบภายหลังไหม
                'sold_at' => $p->sold_at ?? $p->updated_at, // วันที่ขาย
                'counterpart' => $other ? ['id' => $other->id, 'name' => $other->name] : null, // null = ไม่ได้ระบุผู้ซื้อ
                'conversation_id' => $room?->id, // ไปที่แชท
                'my_review' => $mine ? ['rating' => $mine->rating, 'comment' => $mine->comment] : null,
                'can_review' => $buyerId !== null && ! $mine, // ให้คะแนนได้เมื่อมีผู้ซื้อและยังไม่ได้ให้
            ];
        });

        return $page->toArray();
    }
}
