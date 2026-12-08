<?php

namespace App\Http\Controllers;

use App\Enums\ProductStatus;
use App\Enums\ProductType;
use App\Enums\RentalStatus;
use App\Http\Requests\RentalDatesRequest;
use App\Http\Resources\RentalResource;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\Product;
use App\Models\Rental;
use App\Models\User;
use App\Models\UserBlock;
use App\Services\Notifier;
use App\Services\RentalService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class RentalController extends Controller
{
    private const RELATIONS = ['product.owner', 'product.images', 'renter', 'reviews'];

    public function __construct(private RentalService $rentals, private Notifier $notifier)
    {
    }

    // วันที่ที่ถูกจองแล้ว ใช้ขีดฆ่าในปฏิทิน
    public function availability(Product $product): JsonResponse
    {
        $booked = Rental::query()
            ->where('product_id', $product->id)
            ->whereIn('status', array_map(fn ($s) => $s->value, RentalStatus::occupying()))
            ->where('end_date', '>=', RentalService::today())
            ->orderBy('start_date')
            ->get(['start_date', 'end_date'])
            ->map(fn ($r) => ['start_date' => $r->start_date->toDateString(), 'end_date' => $r->end_date->toDateString()]);

        return response()->json([
            'booked' => $booked,
            'max_days' => RentalService::MAX_DAYS,
            'today' => RentalService::today(),
        ]);
    }

    // คำนวณยอดก่อนยืนยัน (ไม่บันทึกอะไร)
    public function quote(RentalDatesRequest $request, Product $product): JsonResponse
    {
        $this->ensureRentable($product);
        $start = $request->validated('start_date');
        $end = $request->validated('end_date');

        return response()->json($this->rentals->quote($product, $start, $end) + [
            'start_date' => $start,
            'end_date' => $end,
            'available' => $this->rentals->isFree($product, $start, $end),
        ]);
    }

    public function store(RentalDatesRequest $request, Product $product): JsonResponse
    {
        $user = $request->user();
        $this->ensureRentable($product);

        if ($product->user_id === $user->id) {
            throw ValidationException::withMessages(['start_date' => 'เช่าสินค้าของตัวเองไม่ได้']);
        }

        $start = $request->validated('start_date');
        $end = $request->validated('end_date');

        if (! $this->rentals->isFree($product, $start, $end)) {
            throw ValidationException::withMessages(['start_date' => 'ช่วงวันที่เลือกมีคนจองแล้ว กรุณาเลือกวันอื่น']);
        }

        $alreadyRequested = Rental::where('product_id', $product->id)
            ->where('renter_id', $user->id)
            ->whereIn('status', array_map(fn ($s) => $s->value, RentalStatus::active()))
            ->where('start_date', '<=', $end)
            ->where('end_date', '>=', $start)
            ->exists();
        if ($alreadyRequested) {
            throw ValidationException::withMessages(['start_date' => 'คุณมีคำขอเช่าที่ทับช่วงวันนี้อยู่แล้ว']);
        }

        $rental = Rental::create($this->rentals->quote($product, $start, $end) + [
            'product_id' => $product->id,
            'renter_id' => $user->id,
            'start_date' => $start,
            'end_date' => $end,
            'status' => RentalStatus::Pending,
        ]);

        // เปิดห้องแชทกับเจ้าของ (หรือใช้ห้องเดิม) แล้วโพสต์รายละเอียดคำขอลงแชท ผู้เช่าจะถูกพาเข้าห้องนี้ทันที
        $baht = fn (int $n) => '฿' . number_format($n);
        $conversation = $this->postToChat($rental, $product, $user,
            "ขอเช่า " . RentalService::thaiRange($rental) . " ({$rental->days} วัน) ค่าเช่า {$baht($rental->rent_total)}"
            . ($rental->deposit > 0 ? " + มัดจำ {$baht($rental->deposit)}" : '') . " รวม {$baht($rental->total_amount)} · รอเจ้าของตอบรับ");

        $this->notifier->send($product->user_id, 'rental_request', 'มีคำขอเช่าใหม่',
            "{$user->name} ขอเช่า “{$product->title}” " . RentalService::thaiRange($rental),
            $conversation ? "/chats/{$conversation->id}" : '/rentals?tab=requests');

        return (new RentalResource($rental->load(self::RELATIONS)))->response()->setStatusCode(201);
    }

    // รายการที่ฉันไปเช่า
    public function mine(Request $request): AnonymousResourceCollection
    {
        return RentalResource::collection(
            Rental::where('renter_id', $request->user()->id)
                ->with(self::RELATIONS)->latest('id')->paginate(30)
        );
    }

    // คำขอเช่าสินค้าของฉัน (ในฐานะเจ้าของ)
    public function incoming(Request $request): AnonymousResourceCollection
    {
        $myProducts = Product::withTrashed()->where('user_id', $request->user()->id)->select('id');

        return RentalResource::collection(
            Rental::whereIn('product_id', $myProducts)
                ->with(self::RELATIONS)->latest('id')->paginate(30)
        );
    }

    public function show(Request $request, Rental $rental): RentalResource
    {
        $rental->load(self::RELATIONS);
        $user = $request->user();

        abort_unless(
            $user->id === $rental->renter_id || $user->id === $rental->product->user_id || $user->isAdmin(),
            403,
            'คุณไม่มีสิทธิ์ดูรายการนี้',
        );

        return new RentalResource($rental);
    }

    // approve | reject | cancel | pickup | return
    public function act(Request $request, Rental $rental, string $action): JsonResponse|RentalResource
    {
        $user = $request->user();

        return DB::transaction(function () use ($user, $rental, $action) {
            // ล็อกสินค้าก่อน กันเจ้าของกดรับสองคำขอที่ทับวันกันพร้อมกัน
            $product = Product::withTrashed()->whereKey($rental->product_id)->lockForUpdate()->first();
            $rental = Rental::whereKey($rental->id)->lockForUpdate()->first();
            $rental->setRelation('product', $product);

            if (! in_array($action, $rental->actionsFor($user), true)) {
                return response()->json(['message' => 'ทำรายการนี้ไม่ได้ในสถานะปัจจุบัน'], 403);
            }

            switch ($action) {
                case 'approve':
                    $start = $rental->start_date->toDateString();
                    $end = $rental->end_date->toDateString();
                    if (! $this->rentals->isFree($product, $start, $end)) {
                        return response()->json(['message' => 'ช่วงวันนี้มีรายการที่รับไว้แล้ว'], 422);
                    }
                    $rental->update(['status' => RentalStatus::Approved]);
                    // คำขออื่นที่ยังรออยู่และทับวันกัน ถูกปฏิเสธอัตโนมัติ
                    $overlapping = Rental::where('product_id', $product->id)
                        ->where('id', '!=', $rental->id)
                        ->where('status', RentalStatus::Pending->value)
                        ->where('start_date', '<=', $end)
                        ->where('end_date', '>=', $start)
                        ->get();
                    Rental::whereKey($overlapping->modelKeys())->update(['status' => RentalStatus::Rejected->value]);
                    // แจ้งในห้องแชทของคำขอที่ถูกปฏิเสธอัตโนมัติ ผู้ขอจะได้รู้ทันที
                    foreach ($overlapping as $other) {
                        $this->postToChat($other, $product, $user,
                            'คำขอเช่า ' . RentalService::thaiRange($other) . ' ถูกปฏิเสธอัตโนมัติ เพราะเจ้าของรับคำขอของผู้เช่าคนอื่นในช่วงวันนี้แล้ว', false);
                    }
                    break;
                case 'reject':
                    $rental->update(['status' => RentalStatus::Rejected]);
                    break;
                case 'cancel':
                    $rental->update(['status' => RentalStatus::Cancelled]);
                    break;
                case 'pickup':
                    $rental->update(['status' => RentalStatus::PickedUp]);
                    break;
                case 'return':
                    $rental->update(['status' => RentalStatus::Returned]);
                    break;
            }

            // บอกในห้องแชทว่าเกิดอะไรขึ้น (ทั้งสองฝ่ายเห็นตรงกัน การ์ดในแชทจะโหลดสถานะใหม่เอง)
            $range = RentalService::thaiRange($rental);
            $conversation = $this->postToChat($rental, $product, $user, match ($action) {
                'approve' => "เจ้าของรับคำขอเช่า {$range} แล้ว นัดวันเวลาและสถานที่รับของกันในแชทนี้ได้เลย",
                'reject' => "เจ้าของปฏิเสธคำขอเช่า {$range}",
                'cancel' => "{$user->name} ยกเลิกรายการเช่า {$range}",
                'pickup' => 'เจ้าของส่งมอบของแล้ว กำหนดคืน ' . RentalService::thaiDate($rental->end_date->toDateString()),
                'return' => 'เจ้าของได้รับของคืนแล้ว รายการเช่าเสร็จสิ้น ให้คะแนนกันได้ที่การ์ดด้านบนของแชท',
            }, false);

            $this->notifyRentalAction($rental, $product, $user, $action, $conversation);

            return new RentalResource($rental->fresh(self::RELATIONS));
        });
    }

    // แจ้งอีกฝ่ายเมื่อมีการเปลี่ยนสถานะ (คนกดไม่ต้องได้รับแจ้ง)
    private function notifyRentalAction(Rental $rental, Product $product, User $actor, string $action, ?Conversation $conversation = null): void
    {
        $actorIsOwner = $actor->id === $product->user_id;
        $to = $actorIsOwner ? $rental->renter_id : $product->user_id;
        $title = $product->title;

        [$head, $body] = match ($action) {
            'approve' => ['เจ้าของรับคำขอเช่าแล้ว', "คำขอเช่า “{$title}” ได้รับการอนุมัติ นัดรับของกับเจ้าของในแชทได้เลย"],
            'reject' => ['คำขอเช่าถูกปฏิเสธ', "เจ้าของไม่สะดวกให้เช่า “{$title}” ในช่วงที่ขอ"],
            'cancel' => ['มีการยกเลิกรายการเช่า', "รายการเช่า “{$title}” ถูกยกเลิกโดย {$actor->name}"],
            'pickup' => ['บันทึกการส่งมอบแล้ว', "เจ้าของบันทึกว่าส่งมอบ “{$title}” แล้ว อย่าลืมคืนตามกำหนด"],
            'return' => ['บันทึกการคืนของแล้ว', "รายการเช่า “{$title}” เสร็จสิ้น ให้คะแนนอีกฝ่ายได้ในแชท"],
        };

        // กดแจ้งเตือนแล้วเข้าห้องแชทของรายการนี้ (ไม่มีห้อง เช่น บล็อกกันอยู่ ใช้หน้าการเช่าแทน)
        $url = $conversation ? "/chats/{$conversation->id}" : ($actorIsOwner ? '/rentals' : '/rentals?tab=requests');
        $this->notifier->send($to, 'rental_' . $action, $head, $body, $url);
    }

    /**
     * ห้องแชทของรายการเช่านี้ (สินค้าชิ้นนี้ + ผู้เช่าคนนี้) แล้วโพสต์ข้อความระบบ
     * ยังไม่มีห้องจะสร้างให้ ยกเว้นสองฝ่ายบล็อกกันอยู่ หรือ $create = false ($create ใช้ตอนสร้างคำขอเท่านั้น)
     */
    private function postToChat(Rental $rental, Product $product, User $actor, string $body, bool $create = true): ?Conversation
    {
        $conversation = Conversation::where('product_id', $product->id)->where('buyer_id', $rental->renter_id)->first();

        if (! $conversation) {
            if (! $create || UserBlock::between($rental->renter_id, $product->user_id)->exists()) {
                return null;
            }
            $conversation = Conversation::firstOrCreate(['product_id' => $product->id, 'buyer_id' => $rental->renter_id]);
        }

        Message::create([
            'conversation_id' => $conversation->id,
            'sender_id' => $actor->id,
            'type' => Message::SYSTEM,
            'body' => $body,
        ]);
        $conversation->update(['last_message_at' => now()]);

        return $conversation;
    }

    private function ensureRentable(Product $product): void
    {
        if ($product->type !== ProductType::Rent) {
            throw ValidationException::withMessages(['start_date' => 'ประกาศนี้ไม่ได้เปิดให้เช่า']);
        }
        if ($product->status === ProductStatus::Closed) {
            throw ValidationException::withMessages(['start_date' => 'ประกาศนี้ปิดรับการเช่าแล้ว']);
        }
        if ($product->isExpired()) {
            throw ValidationException::withMessages(['start_date' => 'ประกาศนี้หมดอายุแล้ว']);
        }
    }
}
