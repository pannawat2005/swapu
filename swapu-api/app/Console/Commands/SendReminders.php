<?php

namespace App\Console\Commands;

use App\Enums\ProductStatus;
use App\Enums\RentalStatus;
use App\Models\Product;
use App\Models\Rental;
use App\Models\UserNotification;
use App\Services\Notifier;
use App\Services\RentalService;
use Carbon\Carbon;
use Illuminate\Console\Command;

class SendReminders extends Command
{
    protected $signature = 'swapu:send-reminders';

    protected $description = 'ส่งแจ้งเตือนอัตโนมัติ: ประกาศใกล้หมดอายุ/หมดอายุ, ใกล้วันรับของเช่า, เกินกำหนดคืน และลบแจ้งเตือนเก่า';

    private const EXPIRING_DAYS = 3;
    private const KEEP_DAYS = 60;

    public function handle(Notifier $notifier): int
    {
        $sent = $this->listings($notifier) + $this->rentals($notifier);

        $removed = UserNotification::whereNotNull('read_at')
            ->where('read_at', '<', now()->subDays(self::KEEP_DAYS))
            ->delete();

        $this->info("ส่งแจ้งเตือน {$sent} รายการ, ลบแจ้งเตือนเก่า {$removed} รายการ");

        return self::SUCCESS;
    }

    private function listings(Notifier $notifier): int
    {
        $sent = 0;
        $base = Product::query()
            ->where('status', '!=', ProductStatus::Closed->value)
            ->whereNotNull('expires_at');

        // ใกล้หมดอายุ: dedupe ตามวันหมดอายุ ต่ออายุแล้ววันเปลี่ยนจึงเตือนรอบใหม่ได้
        (clone $base)->where('expires_at', '>', now())
            ->where('expires_at', '<=', now()->addDays(self::EXPIRING_DAYS))
            ->each(function (Product $p) use ($notifier, &$sent) {
                $date = $p->expires_at->timezone(RentalService::TIMEZONE)->format('d/m/Y');
                $sent += (bool) $notifier->send(
                    $p->user_id, 'listing_expiring', 'ประกาศใกล้หมดอายุ',
                    "“{$p->title}” จะหมดอายุ {$date} ต่ออายุได้ที่ประกาศของฉัน",
                    '/my-products', 'expiring:' . $p->id . ':' . $p->expires_at->format('Ymd'),
                );
            });

        (clone $base)->where('expires_at', '<=', now())
            ->where('expires_at', '>', now()->subDays(30)) // หมดมานานแล้วไม่ต้องตามเตือน
            ->each(function (Product $p) use ($notifier, &$sent) {
                $sent += (bool) $notifier->send(
                    $p->user_id, 'listing_expired', 'ประกาศหมดอายุแล้ว',
                    "“{$p->title}” ถูกซ่อนจากตลาดแล้ว ต่ออายุด้วยเครดิตเพื่อกลับมาแสดงอีกครั้ง",
                    '/my-products', 'expired:' . $p->id . ':' . $p->expires_at->format('Ymd'),
                );
            });

        return $sent;
    }

    private function rentals(Notifier $notifier): int
    {
        $sent = 0;
        $today = RentalService::today();
        $tomorrow = Carbon::parse($today)->addDay()->toDateString();

        // พรุ่งนี้ถึงวันรับของ (เจ้าของรับคำขอแล้วแต่ยังไม่ส่งมอบ)
        Rental::with('product')
            ->where('status', RentalStatus::Approved->value)
            ->where('start_date', $tomorrow)
            ->each(function (Rental $r) use ($notifier, &$sent) {
                $title = $r->product->title;
                $sent += (bool) $notifier->send($r->renter_id, 'rental_soon', 'พรุ่งนี้ถึงวันรับของเช่า',
                    "“{$title}” นัดรับพรุ่งนี้ ติดต่อเจ้าของเพื่อนัดเวลา", '/rentals', "soon:{$r->id}");
                $sent += (bool) $notifier->send($r->product->user_id, 'rental_soon', 'พรุ่งนี้ถึงวันส่งมอบของเช่า',
                    "“{$title}” มีผู้เช่ามารับพรุ่งนี้", '/rentals', "soon:{$r->id}");
            });

        // เกินกำหนดคืน: เตือนทั้งสองฝ่ายครั้งเดียว
        Rental::with('product')
            ->where('status', RentalStatus::PickedUp->value)
            ->where('end_date', '<', $today)
            ->each(function (Rental $r) use ($notifier, &$sent) {
                $title = $r->product->title;
                $due = $r->end_date->format('d/m/Y');
                $sent += (bool) $notifier->send($r->renter_id, 'rental_overdue', 'เกินกำหนดคืนของเช่า',
                    "“{$title}” ครบกำหนดคืนเมื่อ {$due} กรุณาติดต่อเจ้าของเพื่อคืนของ", '/rentals', "overdue:{$r->id}");
                $sent += (bool) $notifier->send($r->product->user_id, 'rental_overdue', 'ผู้เช่าเกินกำหนดคืนของ',
                    "“{$title}” ครบกำหนดคืนเมื่อ {$due} แต่ยังไม่ได้บันทึกว่าคืนแล้ว", '/rentals', "overdue:{$r->id}");
            });

        return $sent;
    }
}
