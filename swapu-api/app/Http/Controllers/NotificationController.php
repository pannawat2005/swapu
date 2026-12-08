<?php

// ============================================================================
// ไฟล์: swapu-api/app/Http/Controllers/NotificationController.php
// หน้าที่: API การแจ้งเตือน (หน้า /notifications) — ดูรายการ, ทำเครื่องหมายอ่าน 1 รายการ / ทั้งหมด
// เส้นทาง: GET /api/notifications, POST /api/notifications/{notification}/read, POST /api/notifications/read-all
// ============================================================================

namespace App\Http\Controllers; // ที่อยู่ของคลาส

use App\Models\UserNotification; // Model แจ้งเตือน
use Illuminate\Http\JsonResponse; // ชนิดผลลัพธ์ JSON
use Illuminate\Http\Request; // คำขอ HTTP

class NotificationController extends Controller
{
    // รายการแจ้งเตือนของเรา (ใหม่ก่อน หน้าละ 20) ?unread=1 = เฉพาะที่ยังไม่อ่าน
    public function index(Request $request): JsonResponse
    {
        $rows = UserNotification::where('user_id', $request->user()->id) // ของเราเท่านั้น
            ->when($request->boolean('unread'), fn ($q) => $q->whereNull('read_at')) // กรองยังไม่อ่าน
            ->latest('id') // ใหม่ก่อน
            ->paginate(20) // แบ่งหน้า
            // แปลงแต่ละแถวเป็นข้อมูลที่ส่งให้หน้าเว็บ
            ->through(fn (UserNotification $n) => [
                'id' => $n->id,
                'type' => $n->type,
                'title' => $n->title,
                'body' => $n->body,
                'url' => $n->url,
                'read' => $n->read_at !== null, // อ่านแล้วไหม
                'created_at' => $n->created_at,
            ]);

        return response()->json($rows);
    }

    // ทำเครื่องหมายว่าอ่าน 1 รายการ
    public function read(Request $request, UserNotification $notification): JsonResponse
    {
        abort_unless($notification->user_id === $request->user()->id, 404); // ไม่ใช่ของเรา: ทำเหมือนไม่มี

        // ยังไม่อ่าน: บันทึกเวลาอ่าน
        if (! $notification->read_at) {
            $notification->update(['read_at' => now()]);
        }

        return response()->json(['ok' => true]);
    }

    // อ่านทั้งหมด
    public function readAll(Request $request): JsonResponse
    {
        UserNotification::where('user_id', $request->user()->id) // ของเรา
            ->whereNull('read_at') // ที่ยังไม่อ่าน
            ->update(['read_at' => now()]); // ตั้งเวลาอ่าน

        return response()->json(['ok' => true]);
    }
}
