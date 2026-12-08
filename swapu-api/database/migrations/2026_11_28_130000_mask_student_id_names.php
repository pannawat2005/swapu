<?php

// ============================================================================
// ไฟล์: swapu-api/database/migrations/2026_11_28_130000_mask_student_id_names.php
// หน้าที่: เปลี่ยนชื่อที่แสดงของผู้ใช้ที่ยังเป็นรหัสนักศึกษาเต็ม (เช่น s6806021410370)
//         ให้เป็น 'นักศึกษา ปี 68 · K7Q2' เพราะผู้ซื้อ/ผู้ขายคนอื่นเห็นชื่อนี้ (คนที่ตั้งชื่อเองแล้วไม่แตะ)
// ============================================================================

use App\Support\StudentEmail; // ตัวซ่อนรหัส
use Illuminate\Database\Migrations\Migration; // คลาสแม่ของ migration
use Illuminate\Support\Facades\DB; // query ตรงๆ

return new class extends Migration
{
    public function up(): void
    {
        // ตรวจใน PHP (regex ใน SQL ต่างกันระหว่าง MySQL กับ SQLite)
        DB::table('users')->where('name', 'like', 's%')->orderBy('id')->each(function ($user) {
            $masked = StudentEmail::defaultNameFromId($user->name);
            if ($masked !== $user->name) {
                DB::table('users')->where('id', $user->id)->update(['name' => $masked]);
            }
        });
    }

    public function down(): void
    {
        // ย้อนไม่ได้ (ไม่เก็บรหัสเต็มไว้ในชื่อ) รหัสจริงยังอยู่ในอีเมลของผู้ใช้
    }
};
