<?php

namespace App\Http\Controllers;

use App\Http\Resources\MessageResource;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\UserBlock;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;

class MessageController extends Controller
{
    private const PAGE = 50;

    /**
     * ข้อความในห้อง (เรียงเก่า -> ใหม่)
     *  - ไม่ส่ง param: 50 ข้อความล่าสุด
     *  - ?after=ID: ข้อความใหม่กว่า ID (ใช้ดึงซ้ำทุกไม่กี่วินาที)
     *  - ?before=ID: ข้อความเก่ากว่า ID (เลื่อนดูย้อนหลัง)
     * ทุกครั้งที่เปิดดู ถือว่าอ่านถึงข้อความล่าสุดแล้ว
     */
    public function index(Request $request, Conversation $conversation): JsonResponse
    {
        $user = $request->user();
        $this->authorizeParticipant($request, $conversation);

        $params = $request->validate([
            'after' => ['nullable', 'integer', 'min:0'],
            'before' => ['nullable', 'integer', 'min:1'],
        ]);

        $query = $conversation->messages()->with('sender:id,name');

        if (isset($params['after'])) {
            $messages = (clone $query)->where('id', '>', $params['after'])->orderBy('id')->limit(100)->get();
            // สลิปเดิมที่ผู้ขายเพิ่งยืนยัน ไม่ใช่ "ข้อความใหม่" แต่หน้าจออีกฝั่งต้องเห็นสถานะเปลี่ยน
            // จึงแนบสลิปที่ยืนยันแล้วมาทุกครั้ง (มีไม่กี่ใบต่อห้อง) ให้ฝั่งหน้าเว็บทับของเดิมตาม id
            $confirmed = (clone $query)->where('type', Message::SLIP)->whereNotNull('confirmed_at')
                ->where('id', '<=', $params['after'])->orderBy('id')->get();
            $messages = $confirmed->concat($messages)->values();
            $hasMore = false;
        } else {
            if (isset($params['before'])) {
                $query->where('id', '<', $params['before']);
            }
            $messages = $query->orderByDesc('id')->limit(self::PAGE)->get()->reverse()->values();
            $hasMore = $messages->isNotEmpty()
                && $conversation->messages()->where('id', '<', $messages->first()->id)->exists();
        }

        $this->markRead($conversation, $user);
        $messages->each(fn (Message $m) => $m->setRelation('conversation', $conversation));

        return response()->json([
            'data' => MessageResource::collection($messages)->resolve($request),
            'has_more' => $hasMore,
            // อีกฝั่งอ่านถึงข้อความไหนแล้ว (หน้าเว็บใช้แสดง "อ่านแล้ว" ใต้ข้อความของเรา)
            'other_read_id' => (int) ($conversation->isSeller($user) ? $conversation->buyer_read_id : $conversation->seller_read_id),
        ]);
    }

    // ส่งข้อความ รูป หรือสลิป (สลิป = รูปที่ผู้ซื้อแนบให้ผู้ขายตรวจ)
    public function store(Request $request, Conversation $conversation): JsonResponse
    {
        $user = $request->user();
        $this->authorizeParticipant($request, $conversation);

        $data = $request->validate([
            'body' => ['nullable', 'string', 'max:1000'],
            'image' => ['nullable', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'slip' => ['nullable', 'boolean'],
        ], [
            'body.max' => 'ข้อความต้องไม่เกิน :max ตัวอักษร',
            'image.image' => 'ไฟล์ต้องเป็นรูปภาพ',
            'image.mimes' => 'รองรับเฉพาะไฟล์ JPG, PNG, WebP',
            'image.max' => 'รูปต้องไม่เกิน 5 MB',
            'image.uploaded' => 'อัปโหลดรูปไม่สำเร็จ ไฟล์อาจใหญ่เกินที่เซิร์ฟเวอร์กำหนด',
        ]);

        $body = isset($data['body']) ? trim($data['body']) : '';
        $file = $request->file('image');
        $isSlip = (bool) ($data['slip'] ?? false);

        if ($isSlip && ! $file) {
            throw ValidationException::withMessages(['image' => 'กรุณาแนบรูปสลิป']);
        }
        if ($isSlip && $conversation->isSeller($user)) {
            return response()->json(['message' => 'เฉพาะผู้ซื้อที่แนบสลิปได้'], 403);
        }
        if ($body === '' && ! $file) {
            throw ValidationException::withMessages(['body' => 'กรุณาพิมพ์ข้อความหรือแนบรูป']);
        }

        $other = $conversation->isSeller($user) ? $conversation->buyer : $conversation->product->owner;
        $block = UserBlock::between($user->id, $other->id)->first();
        if ($block) {
            return response()->json(['message' => $block->blocker_id === $user->id
                ? 'คุณบล็อกผู้ใช้นี้อยู่ เลิกบล็อกก่อนจึงจะส่งข้อความได้'
                : 'ส่งข้อความถึงผู้ใช้นี้ไม่ได้'], 403);
        }
        if ($other->isSuspended()) {
            return response()->json(['message' => 'ผู้ใช้ฝั่งตรงข้ามไม่พร้อมรับข้อความ'], 422);
        }

        $message = Message::create([
            'conversation_id' => $conversation->id,
            'sender_id' => $user->id,
            'type' => $isSlip ? Message::SLIP : ($file ? Message::IMAGE : Message::TEXT),
            'body' => $body === '' ? null : $body,
            // ไฟล์แชทเก็บแบบส่วนตัว (ไม่อยู่ใน public/storage) เปิดดูผ่าน messages/{id}/file เท่านั้น
            'file_path' => $file?->store("chat/{$conversation->id}", 'local'),
        ]);
        $conversation->update(['last_message_at' => now()]);

        // คนส่งอ่านถึงข้อความของตัวเองแล้ว
        $this->markRead($conversation, $user);

        return $this->respond($message, $conversation, $request, 201);
    }

    // ผู้ขายกด "ยืนยันว่าได้รับเงินแล้ว" บนสลิป
    public function confirm(Request $request, Message $message): JsonResponse
    {
        $user = $request->user();
        $conversation = $message->conversation()->with('product')->first();
        abort_unless($conversation->isParticipant($user), 403, 'คุณไม่ได้อยู่ในห้องแชทนี้');
        abort_unless($conversation->isSeller($user), 403, 'เฉพาะผู้ขายเท่านั้น');

        if ($message->type !== Message::SLIP) {
            return response()->json(['message' => 'ยืนยันได้เฉพาะสลิป'], 422);
        }
        if ($message->confirmed_at !== null) {
            return response()->json(['message' => 'สลิปนี้ยืนยันไปแล้ว'], 422);
        }

        $message->update(['confirmed_at' => now()]);
        Message::create([
            'conversation_id' => $conversation->id,
            'sender_id' => $user->id,
            'type' => Message::SYSTEM,
            'body' => 'ผู้ขายยืนยันว่าได้รับเงินแล้ว กรุณานัดวันเวลาและสถานที่รับของ',
        ]);
        $conversation->update(['last_message_at' => now()]);
        $this->markRead($conversation, $user);

        return $this->respond($message->fresh(), $conversation, $request);
    }

    // เปิดไฟล์แชท: เฉพาะผู้ร่วมสนทนา (หรือแอดมินเมื่อห้องนั้นถูกรายงาน)
    public function file(Request $request, Message $message): Response
    {
        $conversation = $message->conversation()->with('product')->first();
        abort_unless($conversation->canBeViewedBy($request->user()), 403, 'คุณไม่มีสิทธิ์เปิดไฟล์นี้');
        abort_unless($message->hasFile() && Storage::disk('local')->exists($message->file_path), 404);

        return Storage::disk('local')->response($message->file_path, null, [
            'Cache-Control' => 'private, max-age=3600',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    private function respond(Message $message, Conversation $conversation, Request $request, int $status = 200): JsonResponse
    {
        $message->setRelation('conversation', $conversation)->load('sender:id,name');

        return response()->json((new MessageResource($message))->resolve($request), $status);
    }

    private function markRead(Conversation $conversation, $user): void
    {
        $column = $conversation->readColumn($user);
        $latest = (int) $conversation->messages()->max('id');
        if ($latest > (int) $conversation->{$column}) {
            $conversation->forceFill([$column => $latest])->save();
        }
    }

    private function authorizeParticipant(Request $request, Conversation $conversation): void
    {
        $conversation->load(['product.owner', 'buyer']);
        abort_unless($conversation->isParticipant($request->user()), 403, 'คุณไม่ได้อยู่ในห้องแชทนี้');
    }
}
