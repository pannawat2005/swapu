<?php

namespace App\Http\Controllers;

use App\Enums\ProductStatus;
use App\Enums\ProductType;
use App\Enums\RentalStatus;
use App\Http\Resources\ConversationResource;
use App\Http\Resources\RentalResource;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\Product;
use App\Models\Rental;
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

        return (new ConversationResource($conversation))->additional([
            'rentals' => $this->rentalCards($request, $conversation),
        ]);
    }

    /**
     * การ์ดรายการเช่าที่ปักไว้บนห้องแชท (เฉพาะสินค้าให้เช่า): รายการที่ยังไม่จบ
     * และรายการที่คืนของแล้วแต่ผู้ดูยังไม่ได้ให้คะแนน ใหม่สุดก่อน ไม่เกิน 3 รายการ
     */
    private function rentalCards(Request $request, Conversation $conversation): array
    {
        if ($conversation->product->type !== ProductType::Rent) {
            return [];
        }

        $viewerId = $request->user()->id;
        $rentals = Rental::where('product_id', $conversation->product_id)
            ->where('renter_id', $conversation->buyer_id)
            ->with(['product.owner', 'product.images', 'renter', 'reviews'])
            ->latest('id')
            ->limit(20)
            ->get()
            ->filter(fn (Rental $r) => in_array($r->status, RentalStatus::active(), true)
                || ($r->status === RentalStatus::Returned && ! $r->reviews->contains('reviewer_id', $viewerId)))
            ->take(3)
            ->values();

        return RentalResource::collection($rentals)->resolve($request);
    }

    // เริ่มแชทจากหน้าสินค้า (มีห้องอยู่แล้วก็คืนห้องเดิม)
    public function store(Request $request, Product $product): JsonResponse
    {
        $conversation = $this->openRoom($request->user(), $product);

        return $this->created($conversation, $conversation->wasRecentlyCreated ? 201 : 200);
    }

    /**
     * ผู้ซื้อกด "ขอซื้อ" ที่หน้าสินค้า: เปิดห้องแชท (หรือห้องเดิม) บันทึกคำขอ และโพสต์ข้อความระบบ
     * ประกาศยังแสดงในตลาดตามปกติ ผู้ขายเลือกขายให้คนใดคนหนึ่งด้วยปุ่ม "ขายให้คนนี้"
     */
    public function requestPurchase(Request $request, Product $product): JsonResponse
    {
        $user = $request->user();

        if ($product->type !== ProductType::Sale) {
            throw ValidationException::withMessages(['product' => 'สินค้าให้เช่าใช้ปฏิทินจองเช่าแทน']);
        }

        $conversation = $this->openRoom($user, $product);
        if (UserBlock::between($user->id, $product->user_id)->exists()) {
            throw ValidationException::withMessages(['product' => 'ขอซื้อจากผู้ลงประกาศนี้ไม่ได้']);
        }
        if ($product->status === ProductStatus::Closed) {
            throw ValidationException::withMessages(['product' => 'สินค้านี้ขายไปแล้ว']);
        }

        // ขอซ้ำในห้องเดิม: ไม่ต้องโพสต์ข้อความซ้ำ
        if ($conversation->purchase_requested_at === null) {
            $conversation->purchase_requested_at = now();
            $conversation->save();
            $this->systemMessage($conversation, $user->id,
                'ขอซื้อ “' . $product->title . '” ราคา ฿' . number_format((int) $product->price) . ' · รอผู้ขายยืนยัน');
            app(Notifier::class)->send($product->user_id, 'purchase_request', 'มีคนขอซื้อสินค้า',
                "{$user->name} ขอซื้อ “{$product->title}”", "/chats/{$conversation->id}");
        }

        return $this->created($conversation, 200);
    }

    // ยกเลิกคำขอซื้อ: ผู้ซื้อยกเลิกเอง หรือผู้ขายปฏิเสธ
    public function cancelPurchase(Request $request, Conversation $conversation): JsonResponse|ConversationResource
    {
        $this->authorizeParticipant($request, $conversation);
        $user = $request->user();

        if ($conversation->purchase_requested_at === null) {
            return response()->json(['message' => 'ไม่มีคำขอซื้อค้างอยู่'], 422);
        }

        $conversation->purchase_requested_at = null;
        $conversation->save();
        $this->systemMessage($conversation, $user->id, $conversation->isSeller($user)
            ? 'ผู้ขายปฏิเสธคำขอซื้อ'
            : 'ผู้ซื้อยกเลิกคำขอซื้อ');

        return new ConversationResource($conversation->fresh(self::RELATIONS));
    }

    // คนที่ทักแชทเรื่องสินค้าชิ้นนี้ (ให้ผู้ขายเลือกว่า "ขายให้ใคร" ตอนปิดการขายจากหน้าประกาศของฉัน)
    public function buyers(Request $request, Product $product): JsonResponse
    {
        abort_unless($request->user()->id === $product->user_id, 403, 'เฉพาะเจ้าของประกาศ');

        $rows = Conversation::where('product_id', $product->id)
            ->with('buyer:id,name')
            ->orderByRaw('purchase_requested_at is null') // คนที่กดขอซื้อขึ้นก่อน
            ->orderByDesc('last_message_at')
            ->get()
            ->map(fn (Conversation $c) => [
                'conversation_id' => $c->id,
                'id' => $c->buyer->id,
                'name' => $c->buyer->name,
                'requested' => $c->purchase_requested_at !== null,
            ]);

        return response()->json(['data' => $rows]);
    }

    // เปิดห้องแชทของสินค้านี้กับผู้ใช้คนนี้ (มีอยู่แล้วคืนห้องเดิม) ตรวจกติกาเดียวกับ "แชทกับผู้ขาย"
    private function openRoom($user, Product $product): Conversation
    {
        if ($product->user_id === $user->id) {
            throw ValidationException::withMessages(['product' => 'แชทกับตัวเองไม่ได้']);
        }

        $existing = Conversation::where('product_id', $product->id)->where('buyer_id', $user->id)->first();
        if ($existing) {
            return $existing;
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

        return Conversation::firstOrCreate(['product_id' => $product->id, 'buyer_id' => $user->id]);
    }

    // โพสต์ข้อความระบบลงห้อง และขยับห้องขึ้นบนสุดของรายการแชท
    private function systemMessage(Conversation $conversation, int $senderId, string $body): void
    {
        Message::create([
            'conversation_id' => $conversation->id,
            'sender_id' => $senderId,
            'type' => Message::SYSTEM,
            'body' => $body,
        ]);
        $conversation->update(['last_message_at' => now()]);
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
            $product->sold_at = now(); // วันที่ขาย (แสดงในประวัติการซื้อขาย)
            $product->save();

            $conversation->purchase_requested_at = null; // คำขอซื้อของห้องนี้สำเร็จแล้ว
            $conversation->save();
            $this->systemMessage($conversation, $user->id,
                'ผู้ขายยืนยันขายสินค้านี้ให้คุณแล้ว ทั้งสองฝ่ายให้คะแนนกันได้ที่หน้าประวัติการซื้อขาย');

            // คนอื่นที่ขอซื้อไว้: ล้างคำขอและบอกในห้องของเขา
            Conversation::where('product_id', $product->id)
                ->where('id', '!=', $conversation->id)
                ->whereNotNull('purchase_requested_at')
                ->get()
                ->each(function (Conversation $other) use ($user) {
                    $other->purchase_requested_at = null;
                    $other->save();
                    $this->systemMessage($other, $user->id, 'สินค้านี้ขายให้ผู้ซื้อคนอื่นแล้ว');
                });
            app(Notifier::class)->send($conversation->buyer_id, 'sale_closed', 'ผู้ขายยืนยันขายให้คุณแล้ว',
                "ให้คะแนนผู้ขายสำหรับ “{$product->title}” ได้ที่หน้าประวัติการซื้อขาย", '/orders');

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
