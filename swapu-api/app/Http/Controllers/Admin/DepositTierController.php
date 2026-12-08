<?php

// ============================================================================
// ไฟล์: swapu-api/app/Http/Controllers/Admin/DepositTierController.php
// หน้าที่: API แอดมินตั้ง "ช่วงเงินมัดจำ" ของของให้เช่า ตามขั้นมูลค่าสินค้า (หน้า /admin/pricing)
// เส้นทาง: GET /api/admin/deposit-tiers, PUT /api/admin/deposit-tiers
// ============================================================================

namespace App\Http\Controllers\Admin; // ที่อยู่ของคลาส

use App\Http\Controllers\Controller; // คลาสแม่
use App\Models\DepositTier; // Model ตารางช่วงมัดจำ
use App\Services\DepositRules; // ล้างตารางที่จำไว้
use Illuminate\Http\JsonResponse; // ชนิดผลลัพธ์ JSON
use Illuminate\Http\Request; // คำขอ HTTP
use Illuminate\Support\Facades\DB; // transaction
use Illuminate\Validation\ValidationException; // error ตรวจข้อมูล (422)

class DepositTierController extends Controller
{
    // ตารางทั้งหมด เรียงตามมูลค่า
    public function index(): JsonResponse
    {
        return response()->json(DepositTier::orderBy('min_value')->get(['min_value', 'min_percent', 'max_percent']));
    }

    // แทนที่ทั้งตาราง: ต้องมีแถวเริ่มที่ 0 บาท, มัดจำต่ำสุดไม่เกินสูงสุด (มีผลกับการลง/แก้ประกาศหลังจากนี้)
    public function replace(Request $request): JsonResponse
    {
        $data = $request->validate([
            'tiers' => ['required', 'array', 'min:1', 'max:20'],
            'tiers.*.min_value' => ['required', 'integer', 'min:0', 'max:100000000'],
            'tiers.*.min_percent' => ['required', 'integer', 'min:0', 'max:100'],
            'tiers.*.max_percent' => ['required', 'integer', 'min:1', 'max:100'],
        ], [
            'tiers.required' => 'ต้องมีอย่างน้อย 1 แถว',
            'tiers.*.min_percent.max' => 'มัดจำต้องไม่เกิน 100% ของมูลค่าสินค้า',
            'tiers.*.max_percent.max' => 'มัดจำต้องไม่เกิน 100% ของมูลค่าสินค้า',
            'tiers.*.max_percent.min' => 'มัดจำสูงสุดต้องอย่างน้อย 1%',
        ]);

        $values = collect($data['tiers'])->pluck('min_value');
        if ($values->unique()->count() !== $values->count()) {
            throw ValidationException::withMessages(['tiers' => 'มูลค่าเริ่มต้นของแต่ละแถวต้องไม่ซ้ำกัน']);
        }
        if (! $values->contains(0)) {
            throw ValidationException::withMessages(['tiers' => 'ต้องมีแถวที่เริ่มจาก 0 บาท']);
        }
        foreach ($data['tiers'] as $tier) {
            if ($tier['min_percent'] > $tier['max_percent']) {
                throw ValidationException::withMessages(['tiers' => 'มัดจำต่ำสุดต้องไม่มากกว่ามัดจำสูงสุด']);
            }
        }

        DB::transaction(function () use ($data) {
            DepositTier::query()->delete();
            foreach ($data['tiers'] as $tier) {
                DepositTier::create($tier);
            }
        });
        app(DepositRules::class)->forget();

        return $this->index();
    }
}
