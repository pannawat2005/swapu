<?php

namespace App\Console\Commands;

use App\Enums\UserRole;
use App\Models\User;
use App\Support\StudentEmail;
use Illuminate\Console\Command;

class MakeAdmin extends Command
{
    protected $signature = 'swapu:make-admin {email : อีเมลของผู้ใช้ (ต้องเคยล็อกอินเข้าระบบมาก่อน)}';

    protected $description = 'ตั้งผู้ใช้เป็นแอดมิน';

    public function handle(): int
    {
        $user = User::where('email', StudentEmail::normalize($this->argument('email')))->first();

        if (! $user) {
            $this->error('ไม่พบผู้ใช้นี้ ต้องให้เจ้าของอีเมลล็อกอินเข้าระบบอย่างน้อยหนึ่งครั้งก่อน');

            return self::FAILURE;
        }

        $user->role = UserRole::Admin;
        $user->save();

        $this->info("ตั้ง {$user->email} เป็นแอดมินแล้ว");

        return self::SUCCESS;
    }
}
