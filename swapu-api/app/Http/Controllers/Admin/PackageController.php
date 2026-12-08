<?php

// ============================================================================
// ไฟล์: swapu-api/app/Http/Controllers/Admin/PackageController.php
// หน้าที่: API แอดมินจัดการแพ็กเกจเครดิตที่ขาย (หน้า /admin/pricing ส่วนบน)
// เส้นทาง: GET/POST /api/admin/packages, PUT/DELETE /api/admin/packages/{package}
// ============================================================================

namespace App\Http\Controllers\Admin; // ที่อยู่ของคลาส

use App\Http\Controllers\Controller; // คลาสแม่
use App\Models\CreditPackage; // Model แพ็กเกจ
use Illuminate\Http\JsonResponse; // ชนิดผลลัพธ์ JSON
use Illuminate\Http\Request; // คำขอ HTTP

class PackageController extends Controller
{
    // รายการแพ็กเกจทั้งหมด (รวมที่ปิดขาย) เรียงตามลำดับ
    public function index(): JsonResponse
    {
        return response()->json(CreditPackage::orderBy('sort')->orderBy('id')->get());
    }

    // เพิ่มแพ็กเกจ
    public function store(Request $request): JsonResponse
    {
        return response()->json(CreditPackage::create($this->validated($request)), 201); // 201 = สร้างแล้ว
    }

    // แก้ไขแพ็กเกจ
    public function update(Request $request, CreditPackage $package): JsonResponse
    {
        $package->update($this->validated($request)); // บันทึกค่าใหม่

        return response()->json($package);
    }

    // ลบแพ็กเกจได้เสมอ ออเดอร์เก่าเก็บสำเนาชื่อ/เครดิต/ราคาไว้แล้ว ไม่กระทบ
    public function destroy(CreditPackage $package): JsonResponse
    {
        $package->delete(); // ลบ

        return response()->json(['message' => 'ลบแพ็กเกจแล้ว']);
    }

    // ตรวจข้อมูลที่ส่งมา (ใช้ทั้งเพิ่มและแก้ไข)
    private function validated(Request $request): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:60'], // ชื่อ ไม่เกิน 60 ตัว
            'credits' => ['required', 'integer', 'min:1', 'max:100000'], // จำนวนเครดิต
            'price' => ['required', 'integer', 'min:1', 'max:1000000'], // ราคา (บาท)
            'is_active' => ['sometimes', 'boolean'], // เปิดขายไหม
            'sort' => ['sometimes', 'integer', 'min:0', 'max:1000'], // ลำดับการแสดง
        ], [
            // ข้อความ error ภาษาไทย
            'name.required' => 'กรุณาระบุชื่อแพ็กเกจ',
            'credits.required' => 'กรุณาระบุจำนวนเครดิต',
            'credits.min' => 'เครดิตต้องอย่างน้อย 1',
            'price.required' => 'กรุณาระบุราคา (บาท)',
            'price.min' => 'ราคาต้องอย่างน้อย 1 บาท',
            'price.integer' => 'ราคาต้องเป็นจำนวนเต็ม (บาท)',
        ]);
    }
}
