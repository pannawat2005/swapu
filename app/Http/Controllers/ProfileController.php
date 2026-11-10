<?php

namespace App\Http\Controllers;

use App\Enums\RentalStatus;
use App\Models\CreditOrder;
use App\Models\Message;
use App\Models\Product;
use App\Models\Rental;
use App\Models\Report;
use App\Models\UserNotification;
use App\Enums\ReportStatus;
use App\Services\RentalService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProfileController extends Controller
{
    // แก้ชื่อและช่องทางติดต่อของตัวเอง (อีเมลและสิทธิ์แก้ไม่ได้)
    public function update(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'contact' => ['nullable', 'string', 'max:100'],
        ], [
            'name.required' => 'กรุณาระบุชื่อที่แสดง',
            'max' => ':attributeต้องไม่เกิน :max ตัวอักษร',
        ], [
            'name' => 'ชื่อที่แสดง',
            'contact' => 'ช่องทางติดต่อ',
        ]);

        $user = $request->user();
        $user->name = trim($data['name']);
        $user->contact = isset($data['contact']) ? trim($data['contact']) ?: null : null;
        $user->save();

        return response()->json($user);
    }

    // ตัวเลขบนเมนู: คำขอเช่าที่รอให้ฉัน (ในฐานะเจ้าของ) ตอบรับ
    public function summary(Request $request): JsonResponse
    {
        $myProducts = Product::withTrashed()->where('user_id', $request->user()->id)->select('id');

        $summary = [
            'pending_requests' => Rental::whereIn('product_id', $myProducts)
                ->where('status', RentalStatus::Pending->value)
                ->where('end_date', '>=', RentalService::today()) // คำขอที่เลยวันไปแล้วไม่นับ
                ->count(),
        ];

        $summary['unread_messages'] = $this->unreadMessages($request->user()->id);
        $summary['credits'] = $request->user()->credits;
        $summary['unread_notifications'] = UserNotification::where('user_id', $request->user()->id)
            ->whereNull('read_at')->count();

        // แอดมินเห็นจำนวนรายงานที่รอตรวจสอบด้วย
        if ($request->user()->isAdmin()) {
            $summary['open_reports'] = Report::where('status', ReportStatus::Open->value)->count();
            $summary['pending_orders'] = CreditOrder::where('status', CreditOrder::PENDING)->count();
        }

        return response()->json($summary);
    }

    // ข้อความจากอีกฝ่ายที่ยังไม่ได้อ่านในทุกห้องของฉัน (ทั้งฝั่งผู้ซื้อและผู้ขาย)
    private function unreadMessages(int $userId): int
    {
        return Message::query()
            ->join('conversations', 'conversations.id', '=', 'messages.conversation_id')
            ->join('products', 'products.id', '=', 'conversations.product_id')
            ->where('messages.sender_id', '!=', $userId)
            ->where(fn ($q) => $q
                ->where(fn ($b) => $b->where('conversations.buyer_id', $userId)
                    ->whereColumn('messages.id', '>', 'conversations.buyer_read_id'))
                ->orWhere(fn ($s) => $s->where('products.user_id', $userId)
                    ->whereColumn('messages.id', '>', 'conversations.seller_read_id')))
            ->count();
    }
}
