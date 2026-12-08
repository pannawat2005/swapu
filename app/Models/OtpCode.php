<?php

// ============================================================================
// ไฟล์: swapu-api/app/Models/OtpCode.php
// หน้าที่: Model ตาราง otp_codes = รหัส OTP 6 หลักที่ส่งทางอีเมลตอนล็อกอิน (เก็บเป็นค่า hash ไม่เก็บรหัสจริง)
// ใช้ที่: AuthController (requestOtp / verifyOtp)
// ============================================================================

namespace App\Models; // ที่อยู่ของคลาส

use Illuminate\Database\Eloquent\Model; // คลาสแม่ของ Model

class OtpCode extends Model
{
    // ช่องที่กรอกได้: อีเมล, รหัสที่ hash แล้ว, จำนวนครั้งที่กรอกผิด, เวลาหมดอายุ, เวลาที่ใช้แล้ว
    protected $fillable = ['email', 'code_hash', 'attempts', 'expires_at', 'used_at'];

    // แปลงชนิดข้อมูลอัตโนมัติ
    protected $casts = [
        'expires_at' => 'datetime', // เวลาหมดอายุ -> วันเวลา
        'used_at' => 'datetime', // เวลาที่ใช้ -> วันเวลา
    ];
}
