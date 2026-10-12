<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** เส้นทาง /admin/* ใช้ได้เฉพาะแอดมิน (ตรวจที่เซิร์ฟเวอร์ ไม่พึ่งแค่การซ่อนเมนูในหน้าเว็บ) */
class EnsureAdmin
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! $request->user()?->isAdmin()) {
            return response()->json(['message' => 'เฉพาะผู้ดูแลระบบเท่านั้น'], 403);
        }

        return $next($request);
    }
}
