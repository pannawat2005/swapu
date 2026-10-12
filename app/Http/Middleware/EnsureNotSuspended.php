<?php

namespace App\Http\Middleware;

use App\Http\Controllers\AuthController;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** บัญชีที่ถูกระงับใช้ API ไม่ได้ทุกเส้นทาง (หน้าบ้านจะเห็น code = suspended แล้วพาออกจากระบบ) */
class EnsureNotSuspended
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->user()?->isSuspended()) {
            return response()->json([
                'message' => AuthController::SUSPENDED_MESSAGE,
                'code' => 'suspended',
            ], 403);
        }

        return $next($request);
    }
}
