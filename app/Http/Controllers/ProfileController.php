<?php

namespace App\Http\Controllers;

use App\Enums\RentalStatus;
use App\Models\Product;
use App\Models\Rental;
use App\Services\RentalService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProfileController extends Controller
{
    // แก้ชื่อและช่องทางติดต่อของตัวเอง (อีเมลและสิทธิ์แก้ไม่ได้)
    public function update(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'contact' => ['nullable', 'string', 'max:100'],
        ], [
            'name.required' => 'กรุณาระบุชื่อที่แสดง',
            'max' => ':attributeต้องไม่เกิน :max ตัวอักษร',
        ], [
            'name' => 'ชื่อที่แสดง',
            'contact' => 'ช่องทางติดต่อ',
        ]);

        $user = $request->user();
        $user->name = trim($data['name']);
        $user->contact = isset($data['contact']) ? trim($data['contact']) ?: null : null;
        $user->save();

        return response()->json($user);
    }

    // ตัวเลขบนเมนู: คำขอเช่าที่รอให้ฉัน (ในฐานะเจ้าของ) ตอบรับ
    public function summary(Request $request): JsonResponse
    {
        $myProducts = Product::withTrashed()->where('user_id', $request->user()->id)->select('id');

        return response()->json([
            'pending_requests' => Rental::whereIn('product_id', $myProducts)
                ->where('status', RentalStatus::Pending->value)
                ->where('end_date', '>=', RentalService::today()) // คำขอที่เลยวันไปแล้วไม่นับ
                ->count(),
        ]);
    }
}
