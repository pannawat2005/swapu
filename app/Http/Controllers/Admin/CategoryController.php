<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Category;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class CategoryController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(
            Category::withCount('products')->orderBy('name')->get(['id', 'name', 'slug'])
        );
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request);

        $category = Category::create(['name' => $data['name'], 'slug' => $this->uniqueSlug($data['name'])]);

        return response()->json($category->loadCount('products'), 201);
    }

    public function update(Request $request, Category $category): JsonResponse
    {
        $data = $this->validated($request, $category);

        $category->update(['name' => $data['name']]); // slug คงเดิม ลิงก์/ข้อมูลเก่าจะไม่พัง

        return response()->json($category->loadCount('products'));
    }

    public function destroy(Category $category): JsonResponse
    {
        // นับรวมประกาศที่ถูกลบแล้วด้วย เพราะยังอ้างอิงหมวดนี้อยู่ในฐานข้อมูล
        $count = $category->products()->withTrashed()->count();
        if ($count > 0) {
            return response()->json([
                'message' => "ลบไม่ได้ เพราะมีสินค้าอยู่ในหมวดนี้ {$count} รายการ (รวมที่ถูกลบแล้ว) ย้ายหรือเปลี่ยนหมวดก่อน",
            ], 422);
        }

        $category->delete();

        return response()->json(['message' => 'ลบหมวดหมู่แล้ว']);
    }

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
        $base = Str::slug($name) ?: 'cat';
        $slug = $base;
        while (Category::where('slug', $slug)->exists()) {
            $slug = $base . '-' . Str::lower(Str::random(5));
        }

        return $slug;
    }
}
