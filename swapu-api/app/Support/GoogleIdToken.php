<?php

// ============================================================================
// ไฟล์: swapu-api/app/Support/GoogleIdToken.php
// หน้าที่: ตรวจว่า token ที่ได้จากปุ่ม "เข้าสู่ระบบด้วย Google" เป็นของจริง (ลายเซ็น, client id, วันหมดอายุ)
// ใช้ที่: AuthController::google
// ============================================================================

namespace App\Support; // ที่อยู่ของคลาส

use Google\Client as GoogleClient; // ไลบรารี google/apiclient
use Illuminate\Support\Facades\Log; // เขียน log

// ตรวจ ID token ของ Google Identity Services (แยกเป็นคลาสเพื่อให้เทสสลับเป็นตัวปลอมได้)
class GoogleIdToken
{
    /** คืน payload ของ token ที่ผ่านการตรวจลายเซ็น/aud/exp แล้ว หรือ null ถ้าไม่ผ่าน */
    public function verify(string $credential): ?array
    {
        try {
            $client = new GoogleClient(['client_id' => config('services.google.client_id')]); // สร้างตัวตรวจ (GOOGLE_CLIENT_ID ใน .env)
            $payload = $client->verifyIdToken($credential); // ตรวจ token
        } catch (\Throwable $e) {
            Log::warning('Google token verify failed: '.$e->getMessage()); // บันทึกสาเหตุลง log

            return null; // ไม่ผ่าน
        }

        return is_array($payload) ? $payload : null; // ผ่าน = ข้อมูลผู้ใช้ (email ฯลฯ)
    }
}
