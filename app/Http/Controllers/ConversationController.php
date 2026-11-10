<?php

namespace App\Http\Controllers;

use App\Enums\ProductStatus;
use App\Http\Resources\ConversationResource;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\Product;
use App\Models\UserBlock;
use App\Services\Notifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ConversationController extends Controller
{
    private const RELATIONS = ['product.owner', 'product.images', 'buyer:id,name', 'latestMessage'];

    // ห้องแชทของฉัน (ในฐานะผู้ซื้อหรือผู้ขาย) เรียงตามข้อความล่าสุด
    public function index(Request $request): AnonymousResourceCollection
    {
        $user = $request->user();
        $myProducts = Product::withTrashed()->where('user_id', $user->id)->select('id');

        $conversations = Conversation::query()
            ->where(fn ($q) => $q->where('buyer_id', $user->id)->orWhereIn('product_id', $myProducts))
            ->with(self::RELATIONS)
            ->withCount(['messages as unread_count' => fn ($q) => $q
                ->where('messages.sender_id', '!=', $user->id)
                ->whereRaw('messages.id > case when conversations.buyer_id = ? then conversations.buyer_read_id else conversations.seller_read_id end', [$user->id]),
            ])
            ->orderByRaw('last_message_at is null') // ห้องที่ยังไม่มีข้อความไปท้ายสุด
            ->orderByDesc('last_message_at')
            ->orderByDesc('id')
            ->paginate(30);

        return ConversationResource::collection($conversations);
    }

    public function show(Request $request, Conversation $conversation): ConversationResource
    {
        $this->authorizeParticipant($request, $conversation);

        $conversation->load(self::RELATIONS);
        $other = $conversation->isSeller($request->user()) ? $conversation->buyer_id : $conversation->sellerId();
        $conversation->setAttribute(
            'blocked_by_me',
            UserBlock::where('blocker_id', $request->user()->id)->where('blocked_id', $other)->exists(),
        );

        return new ConversationResource($conversation);
    }

    // เริ่มแชทจากหน้าสินค้า (มีห้องอยู่แล้วก็คืนห้องเดิม)
    public function store(Request $request, Product $product): JsonResponse
    {
        $user = $request->user();

        if ($product->user_id === $user->id) {
            throw ValidationException::withMessages(['product' => 'แชทกับตัวเองไม่ได้']);
        }

        $existing = Conversation::where('product_id', $product->id)->where('buyer_id', $user->id)->first();
        if ($existing) {
            return $this->created($existing, 200);
        }

        if (UserBlock::between($user->id, $product->user_id)->exists()) {
            throw ValidationException::withMessages(['product' => 'เริ่มแชทกับผู้ลงประกาศนี้ไม่ได้']);
        }
        if ($product->status === ProductStatus::Closed) {
            throw ValidationException::withMessages(['product' => 'ประกาศนี้ปิดแล้ว เริ่มแชทใหม่ไม่ได้']);
        }
        if ($product->isExpired()) {
            throw ValidationException::withMessages(['product' => 'ประกาศนี้หมดอายุแล้ว']);
        }
        if ($product->owner->isSuspended()) {
            throw ValidationException::withMessages(['product' => 'ผู้ลงประกาศไม่พร้อมรับข้อความ']);
        }

        $conversation = Conversation::firstOrCreate(['product_id' => $product->id, 'buyer_id' => $user->id]);

        return $this->created($conversation, $conversation->wasRecentlyCreated ? 201 : 200);
    }

    // ผู้ขายกด "ขายให้คนนี้": ปิดประกาศและบันทึกผู้ซื้อ (ทำให้รีวิวการขายได้)
    public function sell(Request $request, Conversation $conversation): JsonResponse|ConversationResource
    {
        $user = $request->user();
        $conversation->load('product');
        abort_unless($conversation->isSeller($user), 403, 'เฉพาะผู้ขายเท่านั้น');

        return DB::transaction(function () use ($conversation, $user) {
            $product = Product::whereKey($conversation->product_id)->lockForUpdate()->first();

            if ($product->type->value !== 'sale') {
                return response()->json(['message' => 'สินค้าให้เช่าใช้ระบบจองเช่าแทน'], 422);
            }
            if ($product->status === ProductStatus::Closed) {
                return response()->json(['message' => 'สินค้านี้ปิดการขายไปแล้ว'], 422);
            }

            $product->status = ProductStatus::Closed;
            $product->buyer_id = $conversation->buyer_id;
            $product->save();

            Message::create([
                'conversation_id' => $conversation->id,
                'sender_id' => $user->id,
                'type' => Message::SYSTEM,
                'body' => 'ผู้ขายยืนยันขายสินค้านี้ให้คุณแล้ว ทั้งสองฝ่ายให้คะแนนกันได้ที่หน้าสินค้า',
            ]);
            $conversation->update(['last_message_at' => now()]);
            app(Notifier::class)->send($conversation->buyer_id, 'sale_closed', 'ผู้ขายยืนยันขายให้คุณแล้ว',
                "ให้คะแนนผู้ขายสำหรับ “{$product->title}” ได้ที่หน้าสินค้า", "/products/{$product->id}");

            return new ConversationResource($conversation->fresh(self::RELATIONS));
        });
    }

    private function created(Conversation $conversation, int $status): JsonResponse
    {
        return (new ConversationResource($conversation->load(self::RELATIONS)))
            ->response()
            ->setStatusCode($status);
    }

    private function authorizeParticipant(Request $request, Conversation $conversation): void
    {
        $conversation->load('product');
        abort_unless($conversation->isParticipant($request->user()), 403, 'คุณไม่ได้อยู่ในห้องแชทนี้');
    }
}
