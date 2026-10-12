<?php

namespace App\Http\Controllers;

use App\Models\Announcement;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AnnouncementController extends Controller
{
    // ประกาศ/โปสเตอร์ที่ควรเด้งให้ฉันตอนนี้ (อันเดียว ลำดับความสำคัญสูงสุด) หรือ null
    public function active(Request $request): JsonResponse
    {
        $a = Announcement::nextFor($request->user());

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
        DB::table('announcement_dismissals')->insertOrIgnore([
            'announcement_id' => $announcement->id,
            'user_id' => $request->user()->id,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json(['dismissed' => true]);
    }
}
