<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\CreditPackage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PackageController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(CreditPackage::orderBy('sort')->orderBy('id')->get());
    }

    public function store(Request $request): JsonResponse
    {
        return response()->json(CreditPackage::create($this->validated($request)), 201);
    }

    public function update(Request $request, CreditPackage $package): JsonResponse
    {
        $package->update($this->validated($request));

        return response()->json($package);
    }

    // ลบแพ็กเกจได้เสมอ ออเดอร์เก่าเก็บสำเนาชื่อ/เครดิต/ราคาไว้แล้ว ไม่กระทบ
    public function destroy(CreditPackage $package): JsonResponse
    {
        $package->delete();

        return response()->json(['message' => 'ลบแพ็กเกจแล้ว']);
    }

    private function validated(Request $request): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:60'],
            'credits' => ['required', 'integer', 'min:1', 'max:100000'],
            'price' => ['required', 'integer', 'min:1', 'max:1000000'],
            'is_active' => ['sometimes', 'boolean'],
            'sort' => ['sometimes', 'integer', 'min:0', 'max:1000'],
        ], [
            'name.required' => 'กรุณาระบุชื่อแพ็กเกจ',
            'credits.required' => 'กรุณาระบุจำนวนเครดิต',
            'credits.min' => 'เครดิตต้องอย่างน้อย 1',
            'price.required' => 'กรุณาระบุราคา (บาท)',
            'price.min' => 'ราคาต้องอย่างน้อย 1 บาท',
            'price.integer' => 'ราคาต้องเป็นจำนวนเต็ม (บาท)',
        ]);
    }
}
