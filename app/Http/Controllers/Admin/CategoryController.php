<?php

// ============================================================================
// ไฟล์: swapu-api/app/Http/Controllers/Admin/CategoryController.php
// หน้าที่: API แอดมินจัดการหมวดหมู่ (หน้า /admin/categories) — ดู, เพิ่ม, เปลี่ยนชื่อ, ลบ (ลบได้เฉพาะหมวดที่ไม่มีสินค้า)
// เส้นทาง: GET/POST /api/admin/categories, PUT/DELETE /api/admin/categories/{category}
// ============================================================================

namespace App\Http\Controllers\Admin; // ที่อยู่ของคลาส

use App\Http\Controllers\Controller; // คลาสแม่
use App\Models\Category; // Model หมวดหมู่
use Illuminate\Http\JsonResponse; // ชนิดผลลัพธ์ JSON
use Illuminate\Http\Request; // คำขอ HTTP
use Illuminate\Support\Str; // ตัวช่วยข้อความ
use Illuminate\Validation\Rule; // กฎตรวจข้อมูล

class CategoryController extends Controller
{
    // หมวดหมู่ทั้งหมด พร้อมจำนวนสินค้า
    public function index(): JsonResponse
    {
        return response()->json(
            Category::withCount('products')->orderBy('name')->get(['id', 'name', 'slug'])
        );
    }

    // เพิ่มหมวดหมู่
    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request); // ตรวจชื่อ

        $category = Category::create(['name' => $data['name'], 'slug' => $this->uniqueSlug($data['name'])]); // สร้าง + slug ไม่ซ้ำ

        return response()->json($category->loadCount('products'), 201);
    }

    // เปลี่ยนชื่อหมวดหมู่
    public function update(Request $request, Category $category): JsonResponse
    {
        $data = $this->validated($request, $category); // ตรวจชื่อ (ไม่นับตัวเอง)

        $category->update(['name' => $data['name']]); // slug คงเดิม ลิงก์/ข้อมูลเก่าจะไม่พัง

        return response()->json($category->loadCount('products'));
    }

    // ลบหมวดหมู่
    public function destroy(Category $category): JsonResponse
    {
        // นับรวมประกาศที่ถูกลบแล้วด้วย เพราะยังอ้างอิงหมวดนี้อยู่ในฐานข้อมูล
        $count = $category->products()->withTrashed()->count();
        // มีสินค้าอยู่: ลบไม่ได้
        if ($count > 0) {
            return response()->json([
                'message' => "ลบไม่ได้ เพราะมีสินค้าอยู่ในหมวดนี้ {$count} รายการ (รวมที่ถูกลบแล้ว) ย้ายหรือเปลี่ยนหมวดก่อน",
            ], 422);
        }

        $category->delete(); // ลบ

        return response()->json(['message' => 'ลบหมวดหมู่แล้ว']);
    }

    // ตรวจชื่อหมวด: ต้องมี, ไม่เกิน 100 ตัว, ไม่ซ้ำ
    private function validated(Request $request, ?Category $category = null): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:100', Rule::unique('categories', 'name')->ignore($category?->id)],
        ], [
            'name.required' => 'กรุณาระบุชื่อหมวดหมู่',
            'name.max' => 'ชื่อหมวดหมู่ต้องไม่เกิน 100 ตัวอักษร',
            'name.unique' => 'มีหมวดหมู่ชื่อนี้อยู่แล้ว',
        ]);
    }

    // ชื่อภาษาไทยทำ slug แบบอังกฤษไม่ได้ จึงใช้รหัสสุ่มแทน
    private function uniqueSlug(string $name): string
    {
        $base = Str::slug($name) ?: 'cat'; // slug จากชื่อ (ภาษาไทยได้ค่าว่าง จึงใช้ 'cat')
        $slug = $base;
        // ซ้ำ: ต่อท้ายด้วยตัวอักษรสุ่ม 5 ตัว
        while (Category::where('slug', $slug)->exists()) {
            $slug = $base.'-'.Str::lower(Str::random(5));
        }

        return $slug;
    }
}
