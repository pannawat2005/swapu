<?php

namespace App\Http\Controllers;

use App\Enums\ProductType;
use App\Models\CreditPackage;
use App\Models\CreditTier;
use App\Services\CreditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class PricingController extends Controller
{
    public function __construct(private CreditService $credits)
    {
    }

    // อัตราเครดิต แพ็กเกจที่ขาย และยอดคงเหลือของฉัน
    public function show(Request $request): JsonResponse
    {
        return response()->json([
            'balance' => $request->user()->credits,
            'welcome_credits' => config('swapu.welcome_credits'),
            'listing_days' => config('swapu.listing_days'),
            'tiers' => CreditTier::orderBy('min_value')->get(['min_value', 'credits']),
            'packages' => CreditPackage::where('is_active', true)->orderBy('sort')->orderBy('id')->get(['id', 'name', 'credits', 'price']),
            'payments_ready' => filled(config('swapu.promptpay_id')),
        ]);
    }

    // ลงประกาศแบบนี้ใช้กี่เครดิต (หน้าลงขายเรียกตอนกรอกราคา)
    public function quote(Request $request): JsonResponse
    {
        $data = $request->validate([
            'type' => ['required', Rule::enum(ProductType::class)],
            'price' => ['nullable', 'integer', 'min:0', 'max:10000000'],
            'rent_price_per_day' => ['nullable', 'integer', 'min:0', 'max:10000000'],
            'deposit' => ['nullable', 'integer', 'min:0', 'max:10000000'],
        ]);

        $cost = $this->credits->costFor(
            ProductType::from($data['type']),
            $data['price'] ?? null,
            $data['rent_price_per_day'] ?? null,
            $data['deposit'] ?? null,
        );

        return response()->json([
            'credits' => $request->user()->isAdmin() ? 0 : $cost, // แอดมินลงฟรี
            'balance' => $request->user()->credits,
        ]);
    }
}
