<?php

// ============================================================================
// ไฟล์: swapu-api/app/Models/User.php
// หน้าที่: Model ตาราง users = ผู้ใช้ (นักศึกษา/แอดมิน) ชื่อ, อีเมล, ช่องทางติดต่อ, บทบาท, เครดิต, สถานะถูกระงับ
//         สร้างบัญชีใหม่แล้วได้เครดิตต้อนรับอัตโนมัติ
// ============================================================================

namespace App\Models; // ที่อยู่ของคลาส

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use App\Enums\UserRole; // enum บทบาท
use App\Services\CreditService; // บริการเครดิต (ให้เครดิตต้อนรับ)
use Database\Factories\UserFactory; // factory ข้อมูลทดสอบ
use Illuminate\Database\Eloquent\Factories\HasFactory; // ใช้ factory
use Illuminate\Database\Eloquent\Relations\BelongsToMany; // หลายต่อหลาย
use Illuminate\Database\Eloquent\Relations\HasMany; // หนึ่งต่อหลาย
use Illuminate\Foundation\Auth\User as Authenticatable; // คลาสแม่ของผู้ใช้ที่ล็อกอินได้
use Illuminate\Notifications\Notifiable; // ส่ง notification ของ Laravel
use Laravel\Sanctum\HasApiTokens; // token สำหรับ API (Sanctum)

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name', // ชื่อที่แสดง
        'email', // อีเมล
        'password', // รหัสผ่าน (เฉพาะแอดมิน)
        'contact', // ช่องทางติดต่อ
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password', // ไม่ส่งรหัสผ่านออกไปใน JSON
        'remember_token',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime', // เวลายืนยันอีเมล
            'password' => 'hashed', // ตั้งรหัสผ่านแล้ว hash ให้อัตโนมัติ
            'role' => UserRole::class, // บทบาท -> enum
            'suspended_at' => 'datetime', // เวลาที่ถูกระงับ (null = ปกติ)
        ];
    }

    // ทำงานอัตโนมัติเมื่อมีเหตุการณ์กับ Model
    protected static function booted(): void
    {
        // ทุกบัญชีที่สมัครใหม่ได้เครดิตต้อนรับ (ตั้งค่าที่ config swapu.welcome_credits)
        static::created(fn (User $user) => app(CreditService::class)->grantWelcome($user));
    }

    // ประกาศของผู้ใช้
    public function products(): HasMany
    {
        return $this->hasMany(Product::class);
    }

    // ประวัติเครดิต
    public function creditTransactions(): HasMany
    {
        return $this->hasMany(CreditTransaction::class);
    }

    /** รายการเช่าที่ผู้ใช้นี้ไปเช่าเอง (ในฐานะผู้เช่า) */
    public function rentals(): HasMany
    {
        return $this->hasMany(Rental::class, 'renter_id');
    }

    /** สินค้าที่บันทึกไว้ (Wishlist) */
    public function wishlist(): BelongsToMany
    {
        return $this->belongsToMany(Product::class, 'wishlists')->withTimestamps();
    }

    // เป็นแอดมินไหม
    public function isAdmin(): bool
    {
        return $this->role === UserRole::Admin;
    }

    // ถูกระงับไหม
    public function isSuspended(): bool
    {
        return $this->suspended_at !== null;
    }
}
