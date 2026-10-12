<?php

namespace App\Http\Controllers;

use App\Enums\ReportReason;
use App\Enums\ReportStatus;
use App\Models\Conversation;
use App\Models\Product;
use App\Models\Report;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ReportController extends Controller
{
    // รายงานประกาศหรือบัญชี (เห็นเฉพาะแอดมิน ผู้ถูกรายงานไม่รู้ว่าใครรายงาน)
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'target_type' => ['required', Rule::in(['product', 'user', 'conversation'])],
            'target_id' => ['required', 'integer'],
            'reason' => ['required', Rule::enum(ReportReason::class)],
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

        $user = $request->user();
        $type = $data['target_type'];
        $targetId = (int) $data['target_id'];

        if ($type === 'conversation') {
            // รายงานการสนทนาได้เฉพาะผู้ที่อยู่ในห้อง (การรายงานคือสิ่งที่เปิดทางให้แอดมินอ่านห้องนั้น)
            $conversation = Conversation::with('product')->find($targetId);
            if (! $conversation || ! $conversation->isParticipant($user)) {
                throw ValidationException::withMessages(['target_id' => 'ไม่พบห้องแชทนี้']);
            }
            $ownerId = null; // รายงานการสนทนาของตัวเองในห้องที่ตัวเองอยู่ได้ ไม่มีกรณีรายงานตัวเอง
        } elseif ($type === 'product') {
            $product = Product::find($targetId)
                ?? throw ValidationException::withMessages(['target_id' => 'ไม่พบประกาศนี้']);
            $ownerId = $product->user_id;
        } else {
            User::find($targetId)
                ?? throw ValidationException::withMessages(['target_id' => 'ไม่พบบัญชีนี้']);
            $ownerId = $targetId;
        }

        if ($ownerId === $user->id) {
            throw ValidationException::withMessages(['target_id' => 'รายงานของตัวเองไม่ได้']);
        }

        $alreadyOpen = Report::where('reporter_id', $user->id)
            ->where('target_type', $type)->where('target_id', $targetId)
            ->where('status', ReportStatus::Open->value)
            ->exists();
        if ($alreadyOpen) {
            throw ValidationException::withMessages(['target_id' => 'คุณรายงานเรื่องนี้ไว้แล้ว รอผู้ดูแลตรวจสอบ']);
        }

        Report::create([
            'reporter_id' => $user->id,
            'target_type' => $type,
            'target_id' => $targetId,
            'reason' => $data['reason'],
            'details' => isset($data['details']) ? (trim($data['details']) ?: null) : null,
        ]);

        return response()->json(['message' => 'ส่งรายงานแล้ว ผู้ดูแลระบบจะตรวจสอบ'], 201);
    }
}
