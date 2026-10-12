<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\ConversationResource;
use App\Http\Resources\MessageResource;
use App\Models\Conversation;
use App\Models\Message;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ConversationController extends Controller
{
    // แอดมินอ่านแชทได้เฉพาะห้องที่มีผู้ใช้กดรายงานการสนทนานั้น (ไม่มีรายงาน = เปิดไม่ได้)
    public function show(Request $request, Conversation $conversation): JsonResponse
    {
        $conversation->load(['product.owner', 'product.images', 'buyer:id,name', 'latestMessage']);

        abort_unless(
            $conversation->canBeViewedBy($request->user()),
            403,
            'เปิดดูได้เฉพาะแชทที่มีผู้ใช้รายงานเท่านั้น',
        );

        $messages = $conversation->messages()->with('sender:id,name')->orderBy('id')->limit(500)->get();
        $messages->each(fn (Message $m) => $m->setRelation('conversation', $conversation));

        return response()->json([
            'conversation' => (new ConversationResource($conversation))->resolve($request),
            'messages' => MessageResource::collection($messages)->resolve($request),
        ]);
    }
}
