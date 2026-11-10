<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\CreditOrderResource;
use App\Models\CreditOrder;
use App\Services\CreditService;
use App\Services\Notifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class CreditOrderController extends Controller
{
    public function __construct(private CreditService $credits, private Notifier $notifier)
    {
    }

    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'status' => ['nullable', Rule::in(['pending', 'approved', 'rejected', 'cancelled', 'all'])],
        ]);
        $status = $filters['status'] ?? 'pending';

        $orders = CreditOrder::query()
            ->with('user:id,name,email')
            ->when($status !== 'all', fn ($q) => $q->where('status', $status))
            ->latest('id')
            ->paginate(20)
            ->withQueryString();

        return response()->json(CreditOrderResource::collection($orders)->response()->getData(true));
    }

    // อนุมัติ: เครดิตเข้าบัญชีผู้ซื้อ (ทำครั้งเดียว กดซ้ำไม่ได้เครดิตเบิ้ล)
    public function approve(Request $request, CreditOrder $order): JsonResponse
    {
        $note = $this->note($request);

        return DB::transaction(function () use ($request, $order, $note) {
            $locked = CreditOrder::whereKey($order->id)->lockForUpdate()->first();

            if ($locked->status !== CreditOrder::PENDING) {
                return response()->json(['message' => 'ออเดอร์นี้ถูกจัดการไปแล้ว'], 422);
            }

            $this->credits->grant($locked->user, $locked->credits, 'purchase', [
                'order_id' => $locked->id,
                'created_by' => $request->user()->id,
                'note' => "ซื้อ {$locked->package_name} ({$locked->reference})",
            ]);
            $locked->update([
                'status' => CreditOrder::APPROVED,
                'reviewed_by' => $request->user()->id,
                'reviewed_at' => now(),
                'admin_note' => $note,
            ]);
            $this->notifier->send($locked->user_id, 'order_approved', 'ได้รับเครดิตแล้ว',
                "ออเดอร์ {$locked->reference} อนุมัติแล้ว เพิ่ม {$locked->credits} เครดิตเข้าบัญชี", '/credits');

            return (new CreditOrderResource($locked->fresh('user')))->response();
        });
    }

    public function reject(Request $request, CreditOrder $order): JsonResponse
    {
        $request->validate(['note' => ['required', 'string', 'max:300']], [
            'note.required' => 'กรุณาระบุเหตุผลที่ปฏิเสธ (ผู้ซื้อจะเห็นข้อความนี้)',
        ]);
        $note = $this->note($request);

        return DB::transaction(function () use ($request, $order, $note) {
            $locked = CreditOrder::whereKey($order->id)->lockForUpdate()->first();

            if ($locked->status !== CreditOrder::PENDING) {
                return response()->json(['message' => 'ออเดอร์นี้ถูกจัดการไปแล้ว'], 422);
            }

            $locked->update([
                'status' => CreditOrder::REJECTED,
                'reviewed_by' => $request->user()->id,
                'reviewed_at' => now(),
                'admin_note' => $note,
            ]);
            $this->notifier->send($locked->user_id, 'order_rejected', 'ออเดอร์เครดิตไม่ผ่านการตรวจสอบ',
                "ออเดอร์ {$locked->reference}: {$note}", "/credits/orders/{$locked->id}");

            return (new CreditOrderResource($locked->fresh('user')))->response();
        });
    }

    private function note(Request $request): ?string
    {
        $note = $request->validate(['note' => ['nullable', 'string', 'max:300']])['note'] ?? null;

        return $note !== null && trim($note) !== '' ? trim($note) : null;
    }
}
