<?php

// ============================================================================
// ไฟล์: swapu-api/app/Console/Commands/CreateAdmin.php
// หน้าที่: คำสั่ง artisan สร้างบัญชีแอดมิน (ชื่อผู้ใช้+รหัสผ่าน สำหรับหน้า /admin/login) หรือเปลี่ยนรหัสผ่าน
// วิธีใช้: php artisan swapu:create-admin admin --password=รหัสยาว12ตัวขึ้นไป
// ============================================================================

namespace App\Console\Commands; // ที่อยู่ของคลาส

use App\Enums\UserRole; // enum บทบาท
use App\Models\User; // Model ผู้ใช้
use App\Support\PasswordPolicy; // กฎความยาวรหัสผ่าน
use Illuminate\Console\Command; // คลาสแม่ของคำสั่ง
use Illuminate\Support\Str; // ตัวช่วยข้อความ

class CreateAdmin extends Command
{
    // รูปแบบคำสั่ง
    protected $signature = 'swapu:create-admin
        {username : ชื่อผู้ใช้สำหรับล็อกอินที่ /admin/login (ตัวอักษรพิมพ์เล็ก ตัวเลข . _ -)}
        {--password= : รหัสผ่าน (ถ้าไม่ใส่ จะถามแบบไม่แสดงตัวอักษร)}
        {--name=ผู้ดูแลระบบ : ชื่อที่แสดง}';

    protected $description = 'สร้างบัญชีแอดมิน (ล็อกอินด้วยชื่อผู้ใช้ + รหัสผ่าน) หรือเปลี่ยนรหัสผ่านของแอดมินที่มีอยู่'; // คำอธิบาย

    public function handle(): int
    {
        $username = Str::lower(trim($this->argument('username'))); // ชื่อผู้ใช้ตัวเล็ก

        // ตรวจรูปแบบชื่อผู้ใช้
        if (! preg_match('/^[a-z0-9._-]{3,50}$/', $username)) {
            // ชื่อผู้ใช้สั้นเกินไปก็ใช้ไม่ได้ เพื่อไม่ให้เดาง่าย
            $this->error('ชื่อผู้ใช้ต้องยาว 3-50 ตัว ใช้ได้เฉพาะ a-z 0-9 . _ -');

            return self::FAILURE;
        }

        $password = $this->option('password') ?? $this->secret('รหัสผ่านใหม่'); // รับรหัสผ่าน (หรือถาม)
        // ไม่ได้ใส่รหัสผ่าน
        if ($password === null || $password === '') {
            $this->error('ต้องระบุรหัสผ่าน');

            return self::FAILURE;
        }

        $weak = PasswordPolicy::isWeak($password); // สั้นกว่า 12 ตัวไหม
        // รหัสอ่อนใช้ได้เฉพาะเครื่องพัฒนา
        if ($weak && ! app()->environment('local')) {
            $this->error(PasswordPolicy::weakMessage());

            return self::FAILURE;
        }

        $user = User::where('username', $username)->first(); // มีบัญชีนี้อยู่แล้วไหม
        // ชื่อซ้ำกับบัญชีที่ไม่ใช่แอดมิน
        if ($user && $user->role !== UserRole::Admin) {
            $this->error('ชื่อผู้ใช้นี้ถูกใช้โดยบัญชีอื่นที่ไม่ใช่แอดมิน');

            return self::FAILURE;
        }

        $created = $user === null; // สร้างใหม่ไหม
        $user ??= new User(); // ไม่มี: สร้างใหม่
        $user->username = $username; // ชื่อผู้ใช้
        $user->name = $created ? $this->option('name') : $user->name; // ชื่อที่แสดง (เฉพาะตอนสร้าง)
        // อีเมลของแอดมินไม่ใช่อีเมลจริงและไม่ตรงกติกานักศึกษา จึงเข้าทาง OTP/Google ของนักศึกษาไม่ได้
        $user->email = $user->email ?: "{$username}@admin.swapu.local";
        $user->role = UserRole::Admin; // บทบาทแอดมิน
        $user->email_verified_at ??= now(); // ถือว่ายืนยันแล้ว
        $user->password = $password; // cast 'hashed' จะแฮชให้เอง
        $user->save(); // บันทึก
        $user->tokens()->delete(); // เปลี่ยนรหัสแล้ว เด้งออกจากทุกเครื่อง

        $this->info(($created ? 'สร้าง' : 'เปลี่ยนรหัสผ่านของ') . "แอดมิน '{$username}' แล้ว ล็อกอินที่ /admin/login");
        // เตือนเมื่อรหัสอ่อน
        if ($weak) {
            $this->warn('รหัสผ่านนี้สั้นเกินไป ใช้ได้เฉพาะเครื่องพัฒนา (APP_ENV=local) ก่อนเปิดให้คนอื่นเข้า ต้องเปลี่ยนเป็นรหัสยาว 12 ตัวขึ้นไป');
        }

        return self::SUCCESS;
    }
}
