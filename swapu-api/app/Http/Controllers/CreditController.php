<?php

namespace App\Http\Controllers;

use App\Http\Resources\CreditOrderResource;
use App\Models\CreditOrder;
use App\Models\CreditPackage;
use App\Models\CreditTransaction;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;

class CreditController extends Controller
{
    private const MAX_PENDING = 3;

    // ยอดเครดิตและประวัติ (ได้/ใช้)
    public function history(Request $request): JsonResponse
    {
        $rows = CreditTransaction::where('user_id', $request->user()->id)
            ->with('product:id,title')
            ->latest('id')
            ->paginate(20);

        return response()->json([
            'balance' => $request->user()->credits,
            'transactions' => $rows->through(fn (CreditTransaction $t) => [
                'id' => $t->id,
                'amount' => $t->amount,
                'balance_after' => $t->balance_after,
                'type' => $t->type,
                'note' => $t->note,
                'product' => $t->product ? ['id' => $t->product->id, 'title' => $t->product->title] : null,
                'created_at' => $t->created_at,
            ]),
        ]);
    }

    public function orders(Request $request): AnonymousResourceCollection
    {
        return CreditOrderResource::collection(
            CreditOrder::where('user_id', $request->user()->id)->latest('id')->paginate(30)
        );
    }

    // สั่งซื้อแพ็กเกจเครดิต: ได้ QR พร้อมเพย์พร้อมยอดเงิน โอนแล้วแนบสลิป รอแอดมินตรวจ
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate(['package_id' => ['required', 'integer']], [
            'package_id.required' => 'กรุณาเลือกแพ็กเกจ',
        ]);
        $user = $request->user();

        $package = CreditPackage::where('is_active', true)->find($data['package_id'])
            ?? throw ValidationException::withMessages(['package_id' => 'ไม่พบแพ็กเกจนี้']);

        if (CreditOrder::where('user_id', $user->id)->where('status', CreditOrder::PENDING)->count() >= self::MAX_PENDING) {
            throw ValidationException::withMessages([
                'package_id' => 'คุณมีออเดอร์ที่รอชำระหรือรอตรวจสอบครบ ' . self::MAX_PENDING . ' รายการแล้ว กรุณารอหรือยกเลิกก่อน',
            ]);
        }

        $order = CreditOrder::create([
            'user_id' => $user->id,
            'package_id' => $package->id,
            'package_name' => $package->name,
            'credits' => $package->credits,
            'amount' => $package->price,
            'reference' => $this->newReference(),
            'status' => CreditOrder::PENDING,
        ]);

        return (new CreditOrderResource($order))->response()->setStatusCode(201);
    }

    public function show(Request $request, CreditOrder $order): CreditOrderResource
    {
        $this->authorizeOwner($request, $order);

        return new CreditOrderResource($order);
    }

    // แนบ (หรือเปลี่ยน) สลิปโอนเงิน: เก็บแบบส่วนตัว เปิดดูได้เฉพาะเจ้าของออเดอร์และแอดมิน
    public function slip(Request $request, CreditOrder $order): JsonResponse
    {
        $this->authorizeOwner($request, $order, adminAllowed: false);

        if ($order->status !== CreditOrder::PENDING) {
            return response()->json(['message' => 'ออเดอร์นี้ปิดแล้ว แนบสลิปไม่ได้'], 422);
        }

        $request->validate([
            'slip' => ['required', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ], [
            'slip.required' => 'กรุณาแนบรูปสลิป',
            'slip.image' => 'ไฟล์ต้องเป็นรูปภาพ',
            'slip.mimes' => 'รองรับเฉพาะไฟล์ JPG, PNG, WebP',
            'slip.max' => 'รูปต้องไม่เกิน 5 MB',
            'slip.uploaded' => 'อัปโหลดรูปไม่สำเร็จ ไฟล์อาจใหญ่เกินที่เซิร์ฟเวอร์กำหนด',
        ]);

        if ($order->slip_path) {
            Storage::disk('local')->delete($order->slip_path); // เปลี่ยนสลิป: ลบอันเก่า
        }
        $order->update(['slip_path' => $request->file('slip')->store("credit-slips/{$order->id}", 'local')]);

        return (new CreditOrderResource($order->fresh()))->response();
    }

    public function slipFile(Request $request, CreditOrder $order): Response
    {
        $this->authorizeOwner($request, $order);
        abort_unless($order->slip_path && Storage::disk('local')->exists($order->slip_path), 404);

        return Storage::disk('local')->response($order->slip_path, null, [
            'Cache-Control' => 'private, max-age=3600',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function cancel(Request $request, CreditOrder $order): JsonResponse
    {
        $this->authorizeOwner($request, $order, adminAllowed: false);

        if ($order->status !== CreditOrder::PENDING) {
            return response()->json(['message' => 'ยกเลิกได้เฉพาะออเดอร์ที่ยังรอตรวจสอบ'], 422);
        }

        $order->update(['status' => CreditOrder::CANCELLED]);

        return (new CreditOrderResource($order->fresh()))->response();
    }

    private function authorizeOwner(Request $request, CreditOrder $order, bool $adminAllowed = true): void
    {
        $user = $request->user();
        abort_unless(
            $order->user_id === $user->id || ($adminAllowed && $user->isAdmin()),
            403,
            'คุณไม่มีสิทธิ์ดูออเดอร์นี้',
        );
    }

    private function newReference(): string
    {
        do {
            $reference = 'SW' . str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        } while (CreditOrder::where('reference', $reference)->exists());

        return $reference;
    }
}
