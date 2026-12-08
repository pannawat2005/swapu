<?php

// ============================================================================
// ไฟล์: swapu-api/app/Http/Controllers/Admin/TierController.php
// หน้าที่: API แอดมินตั้ง "อัตราเครดิตต่อประกาศ" ตามมูลค่าสินค้า (หน้า /admin/pricing ส่วนล่าง)
// เส้นทาง: GET /api/admin/tiers, PUT /api/admin/tiers
// ============================================================================

namespace App\Http\Controllers\Admin; // ที่อยู่ของคลาส

use App\Http\Controllers\Controller; // คลาสแม่
use App\Models\CreditTier; // Model อัตรา
use App\Services\CreditService; // บริการเครดิต (ล้าง cache อัตรา)
use Illuminate\Http\JsonResponse; // ชนิดผลลัพธ์ JSON
use Illuminate\Http\Request; // คำขอ HTTP
use Illuminate\Support\Facades\DB; // transaction
use Illuminate\Validation\ValidationException; // error ตรวจข้อมูล (422)

class TierController extends Controller
{
    // GET : อัตราทั้งหมด เรียงตามมูลค่า
    public function index(): JsonResponse
    {
        return response()->json(CreditTier::orderBy('min_value')->get(['min_value', 'credits']));
    }

    // แทนที่ตารางอัตราทั้งชุด (ส่งมาทั้งตาราง): ต้องมีแถว "ตั้งแต่ 0 บาท" เสมอ ไม่งั้นสินค้าราคาต่ำจะไม่มีอัตรา
    public function replace(Request $request): JsonResponse
    {
        // ตรวจข้อมูล
        $data = $request->validate([
            'tiers' => ['required', 'array', 'min:1', 'max:20'], // 1-20 แถว
            'tiers.*.min_value' => ['required', 'integer', 'min:0', 'max:100000000'], // มูลค่าเริ่มต้น
            'tiers.*.credits' => ['required', 'integer', 'min:1', 'max:1000'], // เครดิต
        ], [
            'tiers.required' => 'ต้องมีอัตราอย่างน้อย 1 แถว',
            'tiers.*.credits.min' => 'เครดิตต่อประกาศต้องอย่างน้อย 1',
        ]);

        $values = collect($data['tiers'])->pluck('min_value'); // มูลค่าเริ่มต้นทุกแถว
        // ห้ามซ้ำ
        if ($values->unique()->count() !== $values->count()) {
            throw ValidationException::withMessages(['tiers' => 'มูลค่าเริ่มต้นของแต่ละแถวต้องไม่ซ้ำกัน']);
        }
        // ต้องมีแถวเริ่มที่ 0
        if (! $values->contains(0)) {
            throw ValidationException::withMessages(['tiers' => 'ต้องมีแถวที่เริ่มจาก 0 บาท เพื่อให้สินค้าราคาต่ำทุกชิ้นมีอัตรา']);
        }

        // ลบของเดิมแล้วใส่ใหม่ทั้งชุด (ใน transaction: พลาดแล้วย้อนกลับทั้งหมด)
        DB::transaction(function () use ($data) {
            CreditTier::query()->delete();
            foreach ($data['tiers'] as $tier) {
                CreditTier::create(['min_value' => $tier['min_value'], 'credits' => $tier['credits']]);
            }
        });

        app(CreditService::class)->forgetTiers(); // ล้างอัตราที่จำไว้

        return $this->index(); // ตอบกลับด้วยอัตราใหม่
    }
}
