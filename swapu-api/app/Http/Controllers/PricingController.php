<?php

// ============================================================================
// ไฟล์: swapu-api/app/Http/Controllers/PricingController.php
// หน้าที่: API ข้อมูลราคาเครดิต (แพ็กเกจ, อัตราต่อประกาศ, ยอดคงเหลือ) และคำนวณว่าประกาศหนึ่งใช้กี่เครดิต
// เส้นทาง: GET /api/pricing (หน้า /credits, /my-products), GET /api/pricing/quote (ฟอร์มลงขาย)
// ============================================================================

namespace App\Http\Controllers; // ที่อยู่ของคลาส

use App\Enums\ProductType; // enum ประเภทสินค้า
use App\Models\CreditPackage; // Model แพ็กเกจ
use App\Models\CreditTier; // Model อัตรา
use App\Services\CreditService; // บริการคำนวณเครดิต
use Illuminate\Http\JsonResponse; // ชนิดผลลัพธ์ JSON
use Illuminate\Http\Request; // คำขอ HTTP
use Illuminate\Validation\Rule; // กฎตรวจข้อมูล

class PricingController extends Controller
{
    // รับ CreditService เข้ามาใช้ (Laravel ส่งให้อัตโนมัติ)
    public function __construct(private CreditService $credits)
    {
    }

    // อัตราเครดิต แพ็กเกจที่ขาย และยอดคงเหลือของฉัน
    public function show(Request $request): JsonResponse
    {
        return response()->json([
            'balance' => $request->user()->credits, // เครดิตคงเหลือ
            'welcome_credits' => config('swapu.welcome_credits'), // เครดิตต้อนรับผู้ใช้ใหม่
            'listing_days' => config('swapu.listing_days'), // อายุประกาศ (วัน)
            'tiers' => CreditTier::orderBy('min_value')->get(['min_value', 'credits']), // อัตราต่อประกาศ
            'packages' => CreditPackage::where('is_active', true)->orderBy('sort')->orderBy('id')->get(['id', 'name', 'credits', 'price']), // แพ็กเกจที่เปิดขาย
            'payments_ready' => filled(config('swapu.promptpay_id')), // ตั้งเลขพร้อมเพย์แล้วไหม
            // ช่วงมัดจำของของให้เช่า (% ของมูลค่าสินค้า) ให้ฟอร์มลงขายบอกช่วงที่ใส่ได้
            'deposit_tiers' => \App\Models\DepositTier::orderBy('min_value')->get(['min_value', 'min_percent', 'max_percent']),
        ]);
    }

    // ลงประกาศแบบนี้ใช้กี่เครดิต (หน้าลงขายเรียกตอนกรอกราคา)
    public function quote(Request $request): JsonResponse
    {
        // ตรวจข้อมูล
        $data = $request->validate([
            'type' => ['required', Rule::enum(ProductType::class)], // sale / rent
            'price' => ['nullable', 'integer', 'min:0', 'max:10000000'], // ราคาขาย
            'rent_price_per_day' => ['nullable', 'integer', 'min:0', 'max:10000000'], // ค่าเช่าต่อวัน
            'deposit' => ['nullable', 'integer', 'min:0', 'max:10000000'], // มัดจำ
            'item_value' => ['nullable', 'integer', 'min:0', 'max:10000000'], // มูลค่าสินค้า (ของให้เช่า)
        ]);

        // คำนวณเครดิตตามมูลค่า
        $cost = $this->credits->costFor(
            ProductType::from($data['type']),
            $data['price'] ?? null,
            $data['rent_price_per_day'] ?? null,
            $data['deposit'] ?? null,
            $data['item_value'] ?? null,
        );

        return response()->json([
            'credits' => $request->user()->isAdmin() ? 0 : $cost, // แอดมินลงฟรี
            'balance' => $request->user()->credits, // เครดิตคงเหลือ
        ]);
    }
}
