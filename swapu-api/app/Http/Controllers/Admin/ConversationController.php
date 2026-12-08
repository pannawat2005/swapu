<?php

// ============================================================================
// ไฟล์: swapu-api/app/Http/Controllers/Admin/ConversationController.php
// หน้าที่: API แอดมินอ่านห้องแชทที่ถูกรายงาน (อ่านอย่างเดียว) — หน้าเว็บ /admin/conversations/:id
// เส้นทาง: GET /api/admin/conversations/{conversation}
// ============================================================================

namespace App\Http\Controllers\Admin; // ที่อยู่ของคลาส

use App\Http\Controllers\Controller; // คลาสแม่
use App\Http\Resources\ConversationResource; // ตัวแปลงห้องแชทเป็น JSON
use App\Http\Resources\MessageResource; // ตัวแปลงข้อความเป็น JSON
use App\Models\Conversation; // Model ห้องแชท
use App\Models\Message; // Model ข้อความ
use Illuminate\Http\JsonResponse; // ชนิดผลลัพธ์ JSON
use Illuminate\Http\Request; // คำขอ HTTP

class ConversationController extends Controller
{
    // แอดมินอ่านแชทได้เฉพาะห้องที่มีผู้ใช้กดรายงานการสนทนานั้น (ไม่มีรายงาน = เปิดไม่ได้)
    public function show(Request $request, Conversation $conversation): JsonResponse
    {
        $conversation->load(['product.owner', 'product.images', 'buyer:id,name', 'latestMessage']); // โหลดข้อมูลที่เกี่ยวข้อง

        // ไม่มีรายงาน: 403
        abort_unless(
            $conversation->canBeViewedBy($request->user()),
            403,
            'เปิดดูได้เฉพาะแชทที่มีผู้ใช้รายงานเท่านั้น',
        );

        $messages = $conversation->messages()->with('sender:id,name')->orderBy('id')->limit(500)->get(); // ข้อความทั้งหมด (ไม่เกิน 500)
        $messages->each(fn (Message $m) => $m->setRelation('conversation', $conversation)); // ผูกห้องให้ทุกข้อความ (MessageResource ต้องใช้)

        // ตอบกลับ: ข้อมูลห้อง + ข้อความ
        return response()->json([
            'conversation' => (new ConversationResource($conversation))->resolve($request),
            'messages' => MessageResource::collection($messages)->resolve($request),
        ]);
    }
}
