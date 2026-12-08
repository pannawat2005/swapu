<?php

// ============================================================================
// ไฟล์: swapu-api/app/Http/Middleware/EnsureAdmin.php
// หน้าที่: ด่านตรวจก่อนเข้า API /api/admin/* — ไม่ใช่แอดมินได้ 403
// ใช้ที่: routes/api.php (กลุ่ม prefix admin)
// ============================================================================

namespace App\Http\Middleware; // ที่อยู่ของคลาส

use Closure; // ฟังก์ชันส่งต่อคำขอ
use Illuminate\Http\Request; // คำขอ HTTP
use Symfony\Component\HttpFoundation\Response; // ผลลัพธ์ HTTP

/** เส้นทาง /admin/* ใช้ได้เฉพาะแอดมิน (ตรวจที่เซิร์ฟเวอร์ ไม่พึ่งแค่การซ่อนเมนูในหน้าเว็บ) */
class EnsureAdmin
{
    public function handle(Request $request, Closure $next): Response
    {
        // ผู้ใช้ไม่ใช่แอดมิน: ปฏิเสธ
        if (! $request->user()?->isAdmin()) {
            return response()->json(['message' => 'เฉพาะผู้ดูแลระบบเท่านั้น'], 403);
        }

        return $next($request); // เป็นแอดมิน: ไปต่อ
    }
}
