<?php

// ============================================================================
// ไฟล์: swapu-api/app/Http/Controllers/BlockController.php
// หน้าที่: API บล็อก/เลิกบล็อกผู้ใช้ (เมนู ⋯ ในห้องแชท /chats/:id)
// เส้นทาง: PUT /api/users/{user}/block, DELETE /api/users/{user}/block
// ============================================================================

namespace App\Http\Controllers; // ที่อยู่ของคลาส

use App\Models\User; // Model ผู้ใช้
use App\Models\UserBlock; // Model การบล็อก
use Illuminate\Http\JsonResponse; // ชนิดผลลัพธ์ JSON
use Illuminate\Http\Request; // คำขอ HTTP
use Illuminate\Validation\ValidationException; // error ตรวจข้อมูล (422)

/**
 * บล็อกผู้ใช้: หยุดการส่งข้อความระหว่างกันและเริ่มห้องแชทใหม่ไม่ได้ (ห้องเดิมยังอ่านย้อนหลังได้)
 * ทำซ้ำได้ไม่เกิดผลเพิ่ม (idempotent) ผู้ที่ถูกบล็อกจะไม่ได้รับแจ้ง
 */
class BlockController extends Controller
{
    // บล็อก
    public function store(Request $request, User $user): JsonResponse
    {
        $me = $request->user(); // ตัวเรา

        // บล็อกตัวเองไม่ได้
        if ($user->id === $me->id) {
            throw ValidationException::withMessages(['user' => 'บล็อกตัวเองไม่ได้']);
        }
        // บล็อกแอดมินไม่ได้
        if ($user->isAdmin()) {
            throw ValidationException::withMessages(['user' => 'บล็อกผู้ดูแลระบบไม่ได้ หากมีปัญหาให้กดรายงาน']);
        }

        UserBlock::firstOrCreate(['blocker_id' => $me->id, 'blocked_id' => $user->id]); // สร้าง (มีแล้วไม่สร้างซ้ำ)

        return response()->json(['blocked' => true]);
    }

    // เลิกบล็อก
    public function destroy(Request $request, User $user): JsonResponse
    {
        UserBlock::where('blocker_id', $request->user()->id)->where('blocked_id', $user->id)->delete(); // ลบการบล็อก

        return response()->json(['blocked' => false]);
    }
}
