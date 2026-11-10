<?php

namespace App\Services;

use App\Models\User;
use App\Models\UserNotification;
use Illuminate\Database\UniqueConstraintViolationException;

class Notifier
{
    /**
     * สร้างแจ้งเตือนในเว็บให้ผู้ใช้ ไม่เคยทำให้งานหลักล้ม (เช่น อนุมัติออเดอร์ต้องสำเร็จแม้แจ้งเตือนพลาด)
     * ถ้าส่ง $dedupeKey จะสร้างได้ครั้งเดียวต่อผู้ใช้ (คืน null เมื่อเคยแจ้งแล้ว)
     */
    public function send(User|int $user, string $type, string $title, ?string $body = null, ?string $url = null, ?string $dedupeKey = null): ?UserNotification
    {
        $userId = $user instanceof User ? $user->id : $user;

        try {
            if ($dedupeKey && UserNotification::where('user_id', $userId)->where('dedupe_key', $dedupeKey)->exists()) {
                return null;
            }

            return UserNotification::create([
                'user_id' => $userId,
                'type' => $type,
                'title' => $title,
                'body' => $body,
                'url' => $url,
                'dedupe_key' => $dedupeKey,
            ]);
        } catch (UniqueConstraintViolationException) {
            return null;
        } catch (\Throwable $e) {
            report($e);

            return null;
        }
    }
}
