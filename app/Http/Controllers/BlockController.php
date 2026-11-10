<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Models\UserBlock;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * บล็อกผู้ใช้: หยุดการส่งข้อความระหว่างกันและเริ่มห้องแชทใหม่ไม่ได้ (ห้องเดิมยังอ่านย้อนหลังได้)
 * ทำซ้ำได้ไม่เกิดผลเพิ่ม (idempotent) ผู้ที่ถูกบล็อกจะไม่ได้รับแจ้ง
 */
class BlockController extends Controller
{
    public function store(Request $request, User $user): JsonResponse
    {
        $me = $request->user();

        if ($user->id === $me->id) {
            throw ValidationException::withMessages(['user' => 'บล็อกตัวเองไม่ได้']);
        }
        if ($user->isAdmin()) {
            throw ValidationException::withMessages(['user' => 'บล็อกผู้ดูแลระบบไม่ได้ หากมีปัญหาให้กดรายงาน']);
        }

        UserBlock::firstOrCreate(['blocker_id' => $me->id, 'blocked_id' => $user->id]);

        return response()->json(['blocked' => true]);
    }

    public function destroy(Request $request, User $user): JsonResponse
    {
        UserBlock::where('blocker_id', $request->user()->id)->where('blocked_id', $user->id)->delete();

        return response()->json(['blocked' => false]);
    }
}
