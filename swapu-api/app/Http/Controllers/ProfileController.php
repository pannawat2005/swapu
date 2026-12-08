<?php

// ============================================================================
// ไฟล์: swapu-api/app/Http/Controllers/ProfileController.php
// หน้าที่: API แก้โปรไฟล์ตัวเอง (หน้า /profile) และ "ตัวเลขสรุป" บนเมนู (คำขอเช่ารอตอบ, แชทยังไม่อ่าน,
//         แจ้งเตือน, เครดิต, งานแอดมิน)
// เส้นทาง: PATCH /api/me, GET /api/my/summary
// ============================================================================

namespace App\Http\Controllers; // ที่อยู่ของคลาส

use App\Enums\RentalStatus; // enum สถานะเช่า
use App\Models\CreditOrder; // Model ออเดอร์เครดิต
use App\Models\Message; // Model ข้อความ
use App\Models\Product; // Model สินค้า
use App\Models\Rental; // Model การเช่า
use App\Models\Report; // Model รายงาน
use App\Models\UserNotification; // Model แจ้งเตือน
use App\Enums\ReportStatus; // enum สถานะรายงาน
use App\Services\RentalService; // วันนี้ตามเวลาไทย
use Illuminate\Http\JsonResponse; // ชนิดผลลัพธ์ JSON
use Illuminate\Http\Request; // คำขอ HTTP

class ProfileController extends Controller
{
    // แก้ชื่อและช่องทางติดต่อของตัวเอง (อีเมลและสิทธิ์แก้ไม่ได้)
    public function update(Request $request): JsonResponse
    {
        // ตรวจข้อมูล
        $data = $request->validate([
            // ชื่อ: ห้ามมีรหัสนักศึกษาเต็ม (คนซื้อ/ขายเห็นชื่อนี้)
            'name' => ['required', 'string', 'max:100', function (string $attribute, mixed $value, \Closure $fail) {
                if (is_string($value) && \App\Support\StudentEmail::containsFullId($value)) {
                    $fail('ห้ามใช้รหัสนักศึกษาเต็มเป็นชื่อที่แสดง เพื่อความเป็นส่วนตัว ตั้งชื่อเล่นหรือชื่อจริงแทน');
                }
            }],
            'contact' => ['nullable', 'string', 'max:100'], // ช่องทางติดต่อ
        ], [
            'name.required' => 'กรุณาระบุชื่อที่แสดง',
            'max' => ':attributeต้องไม่เกิน :max ตัวอักษร',
        ], [
            'name' => 'ชื่อที่แสดง',
            'contact' => 'ช่องทางติดต่อ',
        ]);

        $user = $request->user(); // ตัวเรา
        $user->name = trim($data['name']); // ตัดช่องว่าง
        $user->contact = isset($data['contact']) ? trim($data['contact']) ?: null : null; // ว่าง = null
        $user->save(); // บันทึก

        return response()->json($user);
    }

    // ตัวเลขบนเมนู: คำขอเช่าที่รอให้ฉัน (ในฐานะเจ้าของ) ตอบรับ
    public function summary(Request $request): JsonResponse
    {
        $myProducts = Product::withTrashed()->where('user_id', $request->user()->id)->select('id'); // id สินค้าของเรา

        $summary = [
            // คำขอเช่าที่รอเราตอบ
            'pending_requests' => Rental::whereIn('product_id', $myProducts)
                ->where('status', RentalStatus::Pending->value)
                ->where('end_date', '>=', RentalService::today()) // คำขอที่เลยวันไปแล้วไม่นับ
                ->count(),
        ];

        $summary['unread_messages'] = $this->unreadMessages($request->user()->id); // ข้อความยังไม่อ่าน
        $summary['credits'] = $request->user()->credits; // เครดิตคงเหลือ
        // แจ้งเตือนยังไม่อ่าน
        $summary['unread_notifications'] = UserNotification::where('user_id', $request->user()->id)
            ->whereNull('read_at')->count();

        // แอดมินเห็นจำนวนรายงานที่รอตรวจสอบด้วย
        if ($request->user()->isAdmin()) {
            $summary['open_reports'] = Report::where('status', ReportStatus::Open->value)->count(); // รายงานรอตรวจ
            $summary['pending_orders'] = CreditOrder::where('status', CreditOrder::PENDING)->count(); // ออเดอร์รอตรวจ
        }

        return response()->json($summary);
    }

    // ข้อความจากอีกฝ่ายที่ยังไม่ได้อ่านในทุกห้องของฉัน (ทั้งฝั่งผู้ซื้อและผู้ขาย)
    private function unreadMessages(int $userId): int
    {
        return Message::query()
            ->join('conversations', 'conversations.id', '=', 'messages.conversation_id') // เชื่อมห้อง
            ->join('products', 'products.id', '=', 'conversations.product_id') // เชื่อมสินค้า (หาผู้ขาย)
            ->where('messages.sender_id', '!=', $userId) // ไม่นับข้อความของเราเอง
            ->where(fn ($q) => $q
                // ฝั่งผู้ซื้อ: ข้อความที่ใหม่กว่าที่เราอ่านถึง
                ->where(fn ($b) => $b->where('conversations.buyer_id', $userId)
                    ->whereColumn('messages.id', '>', 'conversations.buyer_read_id'))
                // ฝั่งผู้ขาย: ข้อความที่ใหม่กว่าที่เราอ่านถึง
                ->orWhere(fn ($s) => $s->where('products.user_id', $userId)
                    ->whereColumn('messages.id', '>', 'conversations.seller_read_id')))
            ->count();
    }
}
