<?php

// ============================================================================
// ไฟล์: swapu-api/app/Console/Commands/SuspendUser.php
// หน้าที่: คำสั่ง artisan ระงับ/ยกเลิกระงับบัญชีจากเทอร์มินัล
// วิธีใช้: php artisan swapu:suspend s6801234567890@email.kmutnb.ac.th
//         php artisan swapu:suspend <email> --lift   (ยกเลิกการระงับ)
// ============================================================================

namespace App\Console\Commands; // ที่อยู่ของคลาส

use App\Models\User; // Model ผู้ใช้
use App\Support\StudentEmail; // ตัวทำอีเมลให้เป็นรูปแบบเดียวกัน
use Illuminate\Console\Command; // คลาสแม่ของคำสั่ง

class SuspendUser extends Command
{
    protected $signature = 'swapu:suspend {email} {--lift : ยกเลิกการระงับ}'; // รูปแบบคำสั่ง

    protected $description = 'ระงับบัญชีผู้ใช้ (หรือยกเลิกการระงับด้วย --lift)'; // คำอธิบาย

    public function handle(): int
    {
        $user = User::where('email', StudentEmail::normalize($this->argument('email')))->first(); // หาผู้ใช้จากอีเมล

        // ไม่พบ
        if (! $user) {
            $this->error('ไม่พบผู้ใช้นี้');

            return self::FAILURE;
        }

        // --lift: ยกเลิกการระงับ
        if ($this->option('lift')) {
            $user->suspended_at = null;
            $user->save();
            $this->info("ยกเลิกการระงับ {$user->email} แล้ว");

            return self::SUCCESS;
        }

        $user->suspended_at = now(); // ตั้งเวลาที่ถูกระงับ
        $user->save();
        $user->tokens()->delete(); // เด้งออกจากระบบทุกเครื่องทันที

        $this->info("ระงับ {$user->email} แล้ว (ออกจากระบบทุกเครื่อง สินค้าถูกซ่อนจากตลาด)");

        return self::SUCCESS;
    }
}
