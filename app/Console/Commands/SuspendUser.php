<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Support\StudentEmail;
use Illuminate\Console\Command;

class SuspendUser extends Command
{
    protected $signature = 'swapu:suspend {email} {--lift : ยกเลิกการระงับ}';

    protected $description = 'ระงับบัญชีผู้ใช้ (หรือยกเลิกการระงับด้วย --lift)';

    public function handle(): int
    {
        $user = User::where('email', StudentEmail::normalize($this->argument('email')))->first();

        if (! $user) {
            $this->error('ไม่พบผู้ใช้นี้');

            return self::FAILURE;
        }

        if ($this->option('lift')) {
            $user->suspended_at = null;
            $user->save();
            $this->info("ยกเลิกการระงับ {$user->email} แล้ว");

            return self::SUCCESS;
        }

        $user->suspended_at = now();
        $user->save();
        $user->tokens()->delete(); // เด้งออกจากระบบทุกเครื่องทันที

        $this->info("ระงับ {$user->email} แล้ว (ออกจากระบบทุกเครื่อง สินค้าถูกซ่อนจากตลาด)");

        return self::SUCCESS;
    }
}
