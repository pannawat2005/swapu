<?php

namespace App\Console\Commands;

use App\Enums\UserRole;
use App\Models\User;
use App\Support\StudentEmail;
use Illuminate\Console\Command;

class MakeAdmin extends Command
{
    protected $signature = 'swapu:make-admin
        {email : อีเมลของผู้ใช้ (ต้องเคยล็อกอินเข้าระบบมาก่อน)}
        {--revoke : ถอนสิทธิ์แอดมิน ให้กลับเป็นผู้ใช้ธรรมดา}';

    protected $description = 'ตั้งผู้ใช้เป็นแอดมิน (หรือถอนสิทธิ์ด้วย --revoke)';

    public function handle(): int
    {
        $user = User::where('email', StudentEmail::normalize($this->argument('email')))->first();

        if (! $user) {
            $this->error('ไม่พบผู้ใช้นี้ ต้องให้เจ้าของอีเมลล็อกอินเข้าระบบอย่างน้อยหนึ่งครั้งก่อน');

            return self::FAILURE;
        }

        if ($this->option('revoke')) {
            if ($user->role !== UserRole::Admin) {
                $this->warn("{$user->email} ไม่ได้เป็นแอดมินอยู่แล้ว");

                return self::SUCCESS;
            }

            // กันถอนจนไม่เหลือใครดูแลระบบ (เลยเข้าหน้าแอดมินไม่ได้อีก)
            if (User::where('role', UserRole::Admin->value)->count() <= 1) {
                $this->error('ถอนไม่ได้ ต้องมีแอดมินอย่างน้อย 1 คน สร้างแอดมินใหม่ด้วย swapu:create-admin ก่อน');

                return self::FAILURE;
            }

            $user->role = UserRole::Student;
            $user->save();
            $user->tokens()->delete(); // ออกจากระบบทุกเครื่อง จะได้ไม่ค้างสิทธิ์เดิม

            $this->info("ถอนสิทธิ์แอดมินของ {$user->email} แล้ว (กลับเป็นผู้ใช้ธรรมดา)");

            return self::SUCCESS;
        }

        $user->role = UserRole::Admin;
        $user->save();

        $this->info("ตั้ง {$user->email} เป็นแอดมินแล้ว");

        return self::SUCCESS;
    }
}
