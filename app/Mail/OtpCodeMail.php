<?php

namespace App\Mail;

use App\Support\ThaiText;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Carbon;

// อีเมลรหัสยืนยัน 6 หลัก: HTML (resources/views/emails/otp.blade.php) + ข้อความล้วนสำหรับโปรแกรมที่ไม่แสดง HTML
// ส่งทันที (ไม่เข้าคิว) เพราะผู้ใช้รอรหัสอยู่หน้าจอ
class OtpCodeMail extends Mailable
{
    use Queueable, SerializesModels;

    private const TZ = 'Asia/Bangkok';

    private const NBSP = "\u{00A0}";

    // โลโก้ = Mark ใน swapu-web/src/components/Brand.jsx เรนเดอร์เป็น PNG (Gmail/Outlook ไม่แสดง SVG) แนบแบบ inline (CID)
    public const LOGO_PATH = 'email/swapu-mark.png';

    /**
     * สีเดียวกับเว็บ (คัดลอกค่ามาเพราะอีเมลอ่านตัวแปร CSS ไม่ได้)
     * - primary*, ink, muted: swapu-web/src/colors.css (โหมดสว่าง / มืด)
     * - mark*: สีของโลโก้ใน Brand.jsx
     */
    public const BRAND = [
        'primary' => '#6d28d9',       // --primary
        'primary_text' => '#5b21b6',  // --primary-text
        'primary_soft' => '#ede9fe',  // --primary-soft
        'ink' => '#0f172a',           // --ink
        'muted' => '#475569',         // --muted
        'line' => '#e2e8f0',
        'bg' => '#f4f4f8',
        'dark_bg' => '#090d1e',       // --bg (มืด)
        'dark_card' => '#121933',     // --card (มืด)
        'dark_line' => '#263063',
        'dark_ink' => '#e9edff',      // --ink (มืด)
        'dark_muted' => '#a8b1d8',    // --muted (มืด)
        'dark_primary_text' => '#c4b5fd', // --primary-text (มืด)
        'mark_yellow' => '#ffd84d',
        'mark_blue' => '#5b6cff',
    ];

    public function __construct(
        public string $code,
        public int $minutes,
        public Carbon $expiresAt,
        public string $email = '',          // อีเมลที่ขอรหัส (แสดงในกล่อง "รายละเอียดคำขอ")
        public ?string $userAgent = null,   // เบราว์เซอร์ที่ขอ ใช้บอกอุปกรณ์แบบย่อ (ไม่เก็บ ไม่แสดง IP)
    ) {}

    public function envelope(): Envelope
    {
        // รหัสขึ้นต้นหัวข้อ: เห็นได้ทันทีจากการแจ้งเตือนบนมือถือ และอีเมลแต่ละฉบับไม่ถูกรวมเป็นบทสนทนาเดียวกัน
        return new Envelope(subject: "{$this->code} คือรหัสเข้าสู่ระบบ SwapU");
    }

    public function content(): Content
    {
        $expires = $this->expiresAt->copy()->setTimezone(self::TZ);
        $requested = $expires->copy()->subMinutes($this->minutes);
        $t = fn (string $s) => ThaiText::wrap($s);
        $nb = self::NBSP;

        return new Content(
            view: 'emails.otp',
            text: 'emails.otp-text',
            with: [
                'brand' => self::BRAND,
                'logoPath' => resource_path(self::LOGO_PATH),
                // ข้อความไทยทั้งหมดผ่าน ThaiText::wrap (แทรก &#8203; ระหว่างคำ) ส่วนเวลา/วันที่ติดกันด้วย &nbsp;
                'th' => [
                    'eyebrow' => $t('เข้าสู่ระบบ SwapU'),
                    'title' => $t('รหัสยืนยันของคุณ'),
                    'lead' => $t('กรอกรหัส 6 หลักนี้ในหน้าเข้าสู่ระบบเพื่อดำเนินการต่อ'),
                    'expires' => $t("หมดอายุใน {$this->minutes}{$nb}นาที (เวลา{$nb}{$expires->format('H:i')}{$nb}น.)"),
                    'once' => $t('ใช้ได้ครั้งเดียว'),
                    'details' => $t('รายละเอียดคำขอ'),
                    'label_email' => $t('อีเมล'),
                    'label_time' => $t('เวลา'),
                    'label_device' => $t('อุปกรณ์'),
                    'requested' => $t(self::thaiDate($requested)."{$nb}เวลา{$nb}{$requested->format('H:i')}{$nb}น."),
                    'device' => ($d = self::describeDevice($this->userAgent)) ? $t($d) : null,
                    'warning' => $t('ไม่ได้ขอรหัสนี้? ไม่ต้องทำอะไร และอย่าส่งรหัสให้ใคร แม้แต่ทีมงาน SwapU'),
                    'tagline' => $t('ตลาดซื้อ ขาย เช่า ของนักศึกษา มจพ.'),
                    'auto' => $t('อีเมลนี้ส่งอัตโนมัติ กรุณาอย่าตอบกลับ'),
                ],
                'emailHtml' => $this->email !== '' ? ThaiText::unlinkedEmail($this->email) : null,
                // ฉบับข้อความล้วน (ไม่มี &#8203;)
                'expiresText' => $expires->format('H:i'),
                'requestedText' => self::thaiDate($requested, ' ').' เวลา '.$requested->format('H:i').' น.',
                'device' => self::describeDevice($this->userAgent),
                'siteUrl' => rtrim((string) config('swapu.frontend_url'), '/'),
                'year' => $requested->year + 543,
            ],
        );
    }

    // '23 พ.ย. 2569' (ค่าเริ่มต้นคั่นด้วย NBSP ไม่ให้วันที่ขาดบรรทัด)
    private static function thaiDate(Carbon $at, string $sep = self::NBSP): string
    {
        $months = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

        return $at->day.$sep.$months[$at->month - 1].$sep.($at->year + 543);
    }

    // อุปกรณ์แบบย่อจาก User-Agent เช่น "Chrome บน macOS" (ไม่รู้จัก = null ไม่แสดงบรรทัดนี้)
    public static function describeDevice(?string $ua): ?string
    {
        if (! $ua) {
            return null;
        }

        $browser = match (true) {
            str_contains($ua, 'Edg/') => 'Edge',
            str_contains($ua, 'OPR/') => 'Opera',
            str_contains($ua, 'SamsungBrowser/') => 'Samsung Internet',
            str_contains($ua, 'Line/') => 'LINE',
            str_contains($ua, 'Firefox/') || str_contains($ua, 'FxiOS/') => 'Firefox',
            str_contains($ua, 'Chrome/') || str_contains($ua, 'CriOS/') => 'Chrome',
            str_contains($ua, 'Safari/') => 'Safari',
            default => null,
        };

        $os = match (true) {
            str_contains($ua, 'iPhone') => 'iPhone',
            str_contains($ua, 'iPad') => 'iPad',
            str_contains($ua, 'Android') => 'Android',
            str_contains($ua, 'Windows') => 'Windows',
            str_contains($ua, 'Mac OS X') || str_contains($ua, 'Macintosh') => 'macOS',
            str_contains($ua, 'CrOS') => 'ChromeOS',
            str_contains($ua, 'Linux') => 'Linux',
            default => null,
        };

        return match (true) {
            $browser && $os => "{$browser} บน {$os}",
            default => $browser ?? $os,
        };
    }
}
