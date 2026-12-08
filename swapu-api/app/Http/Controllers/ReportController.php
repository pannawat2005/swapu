<?php

// ============================================================================
// ไฟล์: swapu-api/app/Http/Controllers/ReportController.php
// หน้าที่: API ผู้ใช้ส่งรายงานปัญหา (ประกาศ / บัญชี / ห้องแชท) ให้แอดมินตรวจ
// เส้นทาง: POST /api/reports   (ปุ่ม "รายงาน" ในหน้าสินค้า, โปรไฟล์, แชท)
// ============================================================================

namespace App\Http\Controllers; // ที่อยู่ของคลาส

use App\Enums\ReportReason; // enum เหตุผล
use App\Enums\ReportStatus; // enum สถานะ
use App\Models\Conversation; // Model ห้องแชท
use App\Models\Product; // Model สินค้า
use App\Models\Report; // Model รายงาน
use App\Models\User; // Model ผู้ใช้
use Illuminate\Http\JsonResponse; // ชนิดผลลัพธ์ JSON
use Illuminate\Http\Request; // คำขอ HTTP
use Illuminate\Validation\Rule; // กฎตรวจข้อมูล
use Illuminate\Validation\ValidationException; // error ตรวจข้อมูล (422)

class ReportController extends Controller
{
    // รายงานประกาศหรือบัญชี (เห็นเฉพาะแอดมิน ผู้ถูกรายงานไม่รู้ว่าใครรายงาน)
    public function store(Request $request): JsonResponse
    {
        // ตรวจข้อมูล
        $data = $request->validate([
            'target_type' => ['required', Rule::in(['product', 'user', 'conversation'])], // ประเภทสิ่งที่รายงาน
            'target_id' => ['required', 'integer'], // รหัสสิ่งที่รายงาน
            'reason' => ['required', Rule::enum(ReportReason::class)], // เหตุผล
            // รายละเอียด: บังคับเมื่อเลือก "อื่นๆ"
            'details' => [
                Rule::requiredIf($request->input('reason') === ReportReason::Other->value),
                'nullable', 'string', 'max:500',
            ],
        ], [
            'target_type.*' => 'ประเภทที่รายงานไม่ถูกต้อง',
            'reason.required' => 'กรุณาเลือกเหตุผล',
            'reason.enum' => 'เหตุผลไม่ถูกต้อง',
            'details.required' => 'กรุณาอธิบายรายละเอียด',
            'details.max' => 'รายละเอียดต้องไม่เกิน :max ตัวอักษร',
        ]);

        $user = $request->user(); // ผู้รายงาน
        $type = $data['target_type']; // ประเภท
        $targetId = (int) $data['target_id']; // รหัส

        if ($type === 'conversation') {
            // รายงานการสนทนาได้เฉพาะผู้ที่อยู่ในห้อง (การรายงานคือสิ่งที่เปิดทางให้แอดมินอ่านห้องนั้น)
            $conversation = Conversation::with('product')->find($targetId);
            if (! $conversation || ! $conversation->isParticipant($user)) {
                throw ValidationException::withMessages(['target_id' => 'ไม่พบห้องแชทนี้']);
            }
            $ownerId = null; // รายงานการสนทนาของตัวเองในห้องที่ตัวเองอยู่ได้ ไม่มีกรณีรายงานตัวเอง
        } elseif ($type === 'product') {
            // รายงานประกาศ: ต้องมีประกาศนี้
            $product = Product::find($targetId)
                ?? throw ValidationException::withMessages(['target_id' => 'ไม่พบประกาศนี้']);
            $ownerId = $product->user_id; // เจ้าของประกาศ
        } else {
            // รายงานบัญชี: ต้องมีผู้ใช้นี้
            User::find($targetId)
                ?? throw ValidationException::withMessages(['target_id' => 'ไม่พบบัญชีนี้']);
            $ownerId = $targetId;
        }

        // ห้ามรายงานตัวเอง/ประกาศของตัวเอง
        if ($ownerId === $user->id) {
            throw ValidationException::withMessages(['target_id' => 'รายงานของตัวเองไม่ได้']);
        }

        // เคยรายงานเรื่องเดียวกันและยังรอตรวจอยู่ไหม
        $alreadyOpen = Report::where('reporter_id', $user->id)
            ->where('target_type', $type)->where('target_id', $targetId)
            ->where('status', ReportStatus::Open->value)
            ->exists();
        if ($alreadyOpen) {
            throw ValidationException::withMessages(['target_id' => 'คุณรายงานเรื่องนี้ไว้แล้ว รอผู้ดูแลตรวจสอบ']);
        }

        // บันทึกรายงาน
        Report::create([
            'reporter_id' => $user->id,
            'target_type' => $type,
            'target_id' => $targetId,
            'reason' => $data['reason'],
            'details' => isset($data['details']) ? (trim($data['details']) ?: null) : null, // ว่าง = null
        ]);

        return response()->json(['message' => 'ส่งรายงานแล้ว ผู้ดูแลระบบจะตรวจสอบ'], 201);
    }
}
