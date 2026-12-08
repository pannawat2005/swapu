<?php

// ============================================================================
// ไฟล์: swapu-api/app/Http/Middleware/EnsureNotSuspended.php
// หน้าที่: ด่านตรวจทุก API ที่ต้องล็อกอิน — บัญชีถูกระงับได้ 403 พร้อม code = suspended
//         (หน้าเว็บ api.js เห็นแล้วจะออกจากระบบและพาไป /login?suspended=1)
// ใช้ที่: routes/api.php (กลุ่ม auth:sanctum)
// ============================================================================

namespace App\Http\Middleware; // ที่อยู่ของคลาส

use App\Http\Controllers\AuthController; // ใช้ข้อความ SUSPENDED_MESSAGE
use Closure; // ฟังก์ชันส่งต่อคำขอ
use Illuminate\Http\Request; // คำขอ HTTP
use Symfony\Component\HttpFoundation\Response; // ผลลัพธ์ HTTP

/** บัญชีที่ถูกระงับใช้ API ไม่ได้ทุกเส้นทาง (หน้าบ้านจะเห็น code = suspended แล้วพาออกจากระบบ) */
class EnsureNotSuspended
{
    public function handle(Request $request, Closure $next): Response
    {
        // ผู้ใช้ถูกระงับ: ปฏิเสธ
        if ($request->user()?->isSuspended()) {
            return response()->json([
                'message' => AuthController::SUSPENDED_MESSAGE, // ข้อความแจ้งถูกระงับ
                'code' => 'suspended', // รหัสให้หน้าเว็บรู้
            ], 403);
        }

        return $next($request); // ปกติ: ไปต่อ
    }
}
