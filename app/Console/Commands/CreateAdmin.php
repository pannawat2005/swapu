<?php

namespace App\Console\Commands;

use App\Enums\UserRole;
use App\Models\User;
use App\Support\PasswordPolicy;
use Illuminate\Console\Command;
use Illuminate\Support\Str;

class CreateAdmin extends Command
{
    protected $signature = 'swapu:create-admin
        {username : ชื่อผู้ใช้สำหรับล็อกอินที่ /admin/login (ตัวอักษรพิมพ์เล็ก ตัวเลข . _ -)}
        {--password= : รหัสผ่าน (ถ้าไม่ใส่ จะถามแบบไม่แสดงตัวอักษร)}
        {--name=ผู้ดูแลระบบ : ชื่อที่แสดง}';

    protected $description = 'สร้างบัญชีแอดมิน (ล็อกอินด้วยชื่อผู้ใช้ + รหัสผ่าน) หรือเปลี่ยนรหัสผ่านของแอดมินที่มีอยู่';

    public function handle(): int
    {
        $username = Str::lower(trim($this->argument('username')));

        if (! preg_match('/^[a-z0-9._-]{3,50}$/', $username)) {
            // ชื่อผู้ใช้สั้นเกินไปก็ใช้ไม่ได้ เพื่อไม่ให้เดาง่าย
            $this->error('ชื่อผู้ใช้ต้องยาว 3-50 ตัว ใช้ได้เฉพาะ a-z 0-9 . _ -');

            return self::FAILURE;
        }

        $password = $this->option('password') ?? $this->secret('รหัสผ่านใหม่');
        if ($password === null || $password === '') {
            $this->error('ต้องระบุรหัสผ่าน');

            return self::FAILURE;
        }

        $weak = PasswordPolicy::isWeak($password);
        if ($weak && ! app()->environment('local')) {
            $this->error(PasswordPolicy::weakMessage());

            return self::FAILURE;
        }

        $user = User::where('username', $username)->first();
        if ($user && $user->role !== UserRole::Admin) {
            $this->error('ชื่อผู้ใช้นี้ถูกใช้โดยบัญชีอื่นที่ไม่ใช่แอดมิน');

            return self::FAILURE;
        }

        $created = $user === null;
        $user ??= new User();
        $user->username = $username;
        $user->name = $created ? $this->option('name') : $user->name;
        // อีเมลของแอดมินไม่ใช่อีเมลจริงและไม่ตรงกติกานักศึกษา จึงเข้าทาง OTP/Google ของนักศึกษาไม่ได้
        $user->email = $user->email ?: "{$username}@admin.swapu.local";
        $user->role = UserRole::Admin;
        $user->email_verified_at ??= now();
        $user->password = $password; // cast 'hashed' จะแฮชให้เอง
        $user->save();
        $user->tokens()->delete(); // เปลี่ยนรหัสแล้ว เด้งออกจากทุกเครื่อง

        $this->info(($created ? 'สร้าง' : 'เปลี่ยนรหัสผ่านของ') . "แอดมิน '{$username}' แล้ว ล็อกอินที่ /admin/login");
        if ($weak) {
            $this->warn('รหัสผ่านนี้สั้นเกินไป ใช้ได้เฉพาะเครื่องพัฒนา (APP_ENV=local) ก่อนเปิดให้คนอื่นเข้า ต้องเปลี่ยนเป็นรหัสยาว 12 ตัวขึ้นไป');
        }

        return self::SUCCESS;
    }
}
