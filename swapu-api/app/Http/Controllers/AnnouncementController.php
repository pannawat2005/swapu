<?php

// ============================================================================
// ไฟล์: swapu-api/app/Http/Controllers/AnnouncementController.php
// หน้าที่: API ป๊อปอัปประกาศ/โปรโมชันฝั่งผู้ใช้ (ใช้ใน components/AnnouncementModal.jsx)
// เส้นทาง: GET /api/announcements/active, POST /api/announcements/{announcement}/dismiss
// ============================================================================

namespace App\Http\Controllers; // ที่อยู่ของคลาส

use App\Models\Announcement; // Model ประกาศ
use Illuminate\Http\JsonResponse; // ชนิดผลลัพธ์ JSON
use Illuminate\Http\Request; // คำขอ HTTP
use Illuminate\Support\Facades\DB; // query ฐานข้อมูลตรงๆ

class AnnouncementController extends Controller
{
    // ประกาศ/โปสเตอร์ที่ควรเด้งให้ฉันตอนนี้ (อันเดียว ลำดับความสำคัญสูงสุด) หรือ null
    public function active(Request $request): JsonResponse
    {
        $a = Announcement::nextFor($request->user()); // หาประกาศที่เหมาะกับผู้ใช้นี้

        // ตอบกลับ (ไม่มีประกาศ = null)
        return response()->json(['data' => $a ? [
            'id' => $a->id,
            'title' => $a->title,
            'body' => $a->body,
            'image_url' => $a->imageUrl(),
            'cta_label' => $a->cta_label,
            'cta_url' => $a->cta_url,
        ] : null]);
    }

    // กด "ไม่ต้องแสดงอีก": จำฝั่งเซิร์ฟเวอร์ จึงไม่เด้งซ้ำแม้ล็อกอินจากเครื่องอื่น
    public function dismiss(Request $request, Announcement $announcement): JsonResponse
    {
        // บันทึกลงตาราง announcement_dismissals (ถ้ามีแล้วไม่ทำซ้ำ)
        DB::table('announcement_dismissals')->insertOrIgnore([
            'announcement_id' => $announcement->id,
            'user_id' => $request->user()->id,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json(['dismissed' => true]);
    }
}
