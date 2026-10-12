<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\CreditTier;
use App\Services\CreditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class TierController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(CreditTier::orderBy('min_value')->get(['min_value', 'credits']));
    }

    // แทนที่ตารางอัตราทั้งชุด (ส่งมาทั้งตาราง): ต้องมีแถว "ตั้งแต่ 0 บาท" เสมอ ไม่งั้นสินค้าราคาต่ำจะไม่มีอัตรา
    public function replace(Request $request): JsonResponse
    {
        $data = $request->validate([
            'tiers' => ['required', 'array', 'min:1', 'max:20'],
            'tiers.*.min_value' => ['required', 'integer', 'min:0', 'max:100000000'],
            'tiers.*.credits' => ['required', 'integer', 'min:1', 'max:1000'],
        ], [
            'tiers.required' => 'ต้องมีอัตราอย่างน้อย 1 แถว',
            'tiers.*.credits.min' => 'เครดิตต่อประกาศต้องอย่างน้อย 1',
        ]);

        $values = collect($data['tiers'])->pluck('min_value');
        if ($values->unique()->count() !== $values->count()) {
            throw ValidationException::withMessages(['tiers' => 'มูลค่าเริ่มต้นของแต่ละแถวต้องไม่ซ้ำกัน']);
        }
        if (! $values->contains(0)) {
            throw ValidationException::withMessages(['tiers' => 'ต้องมีแถวที่เริ่มจาก 0 บาท เพื่อให้สินค้าราคาต่ำทุกชิ้นมีอัตรา']);
        }

        DB::transaction(function () use ($data) {
            CreditTier::query()->delete();
            foreach ($data['tiers'] as $tier) {
                CreditTier::create(['min_value' => $tier['min_value'], 'credits' => $tier['credits']]);
            }
        });

        app(CreditService::class)->forgetTiers();

        return $this->index();
    }
}
