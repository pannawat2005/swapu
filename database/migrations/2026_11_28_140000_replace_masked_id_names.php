<?php

// ============================================================================
// ไฟล์: swapu-api/database/migrations/2026_11_28_140000_replace_masked_id_names.php
// หน้าที่: ชื่อแบบซ่อนรุ่นแรก (s68xxxxxxx0370) ยังเปิดปีกับเลขท้ายที่ใช้แยกคน เดากลับเป็นรหัสเต็มได้
//         จึงเปลี่ยนเป็น 'นักศึกษา ปี 68 · K7Q2' (รหัสสุ่ม ไม่เกี่ยวกับรหัสนักศึกษา)
// ============================================================================

use App\Support\StudentEmail; // ตัวสร้างชื่อเริ่มต้น
use Illuminate\Database\Migrations\Migration; // คลาสแม่ของ migration
use Illuminate\Support\Facades\DB; // query ตรงๆ

return new class extends Migration
{
    public function up(): void
    {
        DB::table('users')->where('name', 'like', 's%')->orderBy('id')->each(function ($user) {
            // เฉพาะชื่อรูปแบบ s + ปี 2 หลัก + xxxxxxx + 4 หลัก
            if (preg_match('/^s(\d{2})x{7}\d{4}$/i', $user->name, $m)) {
                // ใช้ปีเดิม + รหัสสุ่มใหม่ (ส่งรหัสหลอกที่มีแค่ปีให้ตัวสร้างชื่อ)
                $name = StudentEmail::defaultNameFromId('s' . $m[1] . '00000000000');
                DB::table('users')->where('id', $user->id)->update(['name' => $name]);
            }
        });
    }

    public function down(): void
    {
        // ย้อนไม่ได้ (ชื่อเดิมไม่มีประโยชน์ที่จะเก็บไว้)
    }
};
