<?php

// ============================================================================
// ไฟล์: swapu-api/app/Console/Commands/DemoProducts.php
// หน้าที่: สร้างสินค้าตัวอย่าง (ข้อมูลจำลอง) ไว้ลองเลื่อนหน้าตลาด/กรองหมวดหมู่ และลบทิ้งได้ทีหลัง
//         สร้างผู้ขายตัวอย่าง 4 คน (อีเมล @demo.swapu.local ล็อกอินไม่ได้) + สินค้าขาย/เช่าคละหมวด พร้อมรูปสี (SVG)
// วิธีใช้: php artisan swapu:demo-products            (สร้าง 40 ชิ้น)
//         php artisan swapu:demo-products --count=60 (กำหนดจำนวน)
//         php artisan swapu:demo-products --remove   (ลบข้อมูลตัวอย่างทั้งหมด)
// ใช้ได้เฉพาะ APP_ENV=local
// ============================================================================

namespace App\Console\Commands; // ที่อยู่ของคลาส

use App\Enums\ProductStatus; // enum สถานะ
use App\Enums\ProductType; // enum ประเภท
use App\Models\Category; // Model หมวดหมู่
use App\Models\Product; // Model สินค้า
use App\Models\User; // Model ผู้ใช้
use Illuminate\Console\Command; // คลาสแม่ของคำสั่ง
use Illuminate\Support\Facades\DB; // transaction
use Illuminate\Support\Facades\Storage; // เก็บไฟล์รูป
use Illuminate\Support\Str; // ตัวช่วยข้อความ

class DemoProducts extends Command
{
    protected $signature = 'swapu:demo-products {--count=40 : จำนวนสินค้า} {--remove : ลบข้อมูลตัวอย่างทั้งหมด}'; // รูปแบบคำสั่ง

    protected $description = 'สร้าง (หรือลบ) สินค้าตัวอย่างสำหรับทดลองใช้เว็บ'; // คำอธิบาย

    private const DOMAIN = 'demo.swapu.local'; // โดเมนอีเมลของผู้ขายตัวอย่าง (ไม่ตรงกติกานักศึกษา จึงล็อกอินไม่ได้)
    private const IMAGE_DIR = 'products/demo'; // โฟลเดอร์รูปตัวอย่าง (disk public)

    // ผู้ขายตัวอย่าง
    private const SELLERS = ['พี่ต้น (ตัวอย่าง)', 'มายด์ (ตัวอย่าง)', 'โอ๊ต (ตัวอย่าง)', 'แพรว (ตัวอย่าง)'];

    // จุดนัดรับ
    private const PLACES = ['โรงอาหารคณะวิศวะ', 'หน้าหอสมุดกลาง', 'อาคารเรียนรวม', 'ลานจอดรถคณะวิทย์', 'หน้าหอพักนักศึกษา', null];

    // สินค้า: [หมวด slug, ชื่อ, ประเภท, ราคา (ขาย) หรือ ค่าเช่าต่อวัน (เช่า), มัดจำ, สภาพ]
    private const ITEMS = [
        ['books', 'หนังสือแคลคูลัส 1 ฉบับปรับปรุง', 'sale', 250, 0, 'good'],
        ['books', 'ชีทสรุปฟิสิกส์ 1 พร้อมเฉลย', 'sale', 80, 0, 'like_new'],
        ['books', 'หนังสือ Data Structures (ภาษาอังกฤษ)', 'sale', 450, 0, 'fair'],
        ['books', 'หนังสือเตรียมสอบ TOEIC', 'sale', 180, 0, 'good'],
        ['books', 'หนังสือเขียนแบบวิศวกรรม', 'rent', 20, 200, 'good'],
        ['books', 'นิยายแปล ชุด 3 เล่ม', 'sale', 300, 0, 'like_new'],
        ['books', 'หนังสือเคมีทั่วไป', 'sale', 200, 0, 'worn'],
        ['study-supplies', 'เครื่องคิดเลข Casio fx-991EX', 'sale', 650, 0, 'like_new'],
        ['study-supplies', 'เครื่องคิดเลขวิทยาศาสตร์', 'rent', 15, 300, 'good'],
        ['study-supplies', 'ชุดไม้บรรทัดเขียนแบบ + วงเวียน', 'sale', 150, 0, 'good'],
        ['study-supplies', 'กระดานไวท์บอร์ดตั้งโต๊ะ', 'sale', 120, 0, 'fair'],
        ['study-supplies', 'กระเป๋าใส่โน้ตบุ๊ก 15 นิ้ว', 'sale', 290, 0, 'good'],
        ['study-supplies', 'เสื้อกาวน์แล็บ ไซซ์ M', 'rent', 10, 100, 'good'],
        ['study-supplies', 'ปากกาไฮไลต์ ชุด 12 สี (ยังไม่แกะ)', 'sale', 90, 0, 'new'],
        ['electronics', 'โน้ตบุ๊ก Acer Aspire 5 RAM 8GB', 'sale', 9500, 0, 'good'],
        ['electronics', 'ไอแพด 9th Gen 64GB', 'sale', 7200, 0, 'like_new'],
        ['electronics', 'ไอแพดพร้อมปากกา (ให้เช่ารายวัน)', 'rent', 150, 3000, 'good'],
        ['electronics', 'หูฟังบลูทูธ', 'sale', 590, 0, 'like_new'],
        ['electronics', 'จอคอม 24 นิ้ว Full HD', 'sale', 2400, 0, 'good'],
        ['electronics', 'กล้อง Canon EOS M50 + เลนส์คิต', 'rent', 350, 5000, 'like_new'],
        ['electronics', 'Arduino Uno + ชุดเซนเซอร์', 'sale', 480, 0, 'good'],
        ['electronics', 'พาวเวอร์แบงก์ 20000mAh', 'sale', 350, 0, 'fair'],
        ['electronics', 'ลำโพงบลูทูธพกพา', 'rent', 40, 500, 'good'],
        ['clothing', 'ชุดนักศึกษาหญิง เสื้อ + กระโปรง ไซซ์ S', 'sale', 350, 0, 'good'],
        ['clothing', 'กางเกงนักศึกษาชาย เอว 30', 'sale', 200, 0, 'good'],
        ['clothing', 'ชุดครุยรับปริญญา (ให้เช่า)', 'rent', 200, 1000, 'like_new'],
        ['clothing', 'เสื้อช็อปวิศวะ ไซซ์ L', 'sale', 250, 0, 'fair'],
        ['clothing', 'รองเท้าผ้าใบ เบอร์ 42', 'sale', 800, 0, 'like_new'],
        ['clothing', 'สูทสำหรับสัมภาษณ์งาน', 'rent', 150, 800, 'good'],
        ['furniture', 'โต๊ะพับอเนกประสงค์', 'sale', 350, 0, 'good'],
        ['furniture', 'เก้าอี้สำนักงานมีล้อ', 'sale', 900, 0, 'fair'],
        ['furniture', 'ชั้นวางหนังสือ 4 ชั้น', 'sale', 450, 0, 'good'],
        ['furniture', 'พัดลมตั้งพื้น 16 นิ้ว', 'sale', 400, 0, 'worn'],
        ['furniture', 'ตู้เย็นมินิ 1.7 คิว', 'rent', 30, 1000, 'good'],
        ['furniture', 'ที่นอนท็อปเปอร์ 3.5 ฟุต', 'sale', 600, 0, 'like_new'],
        ['other', 'ไม้แบดมินตัน 2 อัน + ลูก', 'sale', 450, 0, 'good'],
        ['other', 'เต็นท์แคมปิ้ง 2 คน', 'rent', 100, 500, 'good'],
        ['other', 'กีตาร์โปร่ง 41 นิ้ว', 'sale', 1800, 0, 'fair'],
        ['other', 'จักรยานแม่บ้าน', 'sale', 1500, 0, 'worn'],
        ['other', 'บอร์ดเกม Catan', 'rent', 50, 300, 'like_new'],
    ];

    // สีพื้นรูปของแต่ละหมวด
    private const COLORS = [
        'books' => '#6366f1', 'study-supplies' => '#0ea5e9', 'electronics' => '#14b8a6',
        'clothing' => '#f43f5e', 'furniture' => '#f59e0b', 'other' => '#8b5cf6',
    ];

    public function handle(): int
    {
        // กันเผลอรันบนเซิร์ฟเวอร์จริง
        if (! app()->environment('local')) {
            $this->error('ใช้ได้เฉพาะเครื่องพัฒนา (APP_ENV=local)');

            return self::FAILURE;
        }

        return $this->option('remove') ? $this->remove() : $this->create(max(1, (int) $this->option('count')));
    }

    // สร้างข้อมูลตัวอย่าง
    private function create(int $count): int
    {
        $categories = Category::pluck('id', 'slug'); // slug -> id
        if ($categories->isEmpty()) {
            $this->error('ยังไม่มีหมวดหมู่ รัน php artisan db:seed ก่อน');

            return self::FAILURE;
        }

        DB::transaction(function () use ($count, $categories) {
            // ผู้ขายตัวอย่าง (มีอยู่แล้วใช้คนเดิม)
            $sellers = collect(self::SELLERS)->map(function (string $name, int $i) {
                $user = User::firstOrNew(['email' => 'demo-' . ($i + 1) . '@' . self::DOMAIN]);
                $user->name = $name;
                $user->password ??= Str::random(32); // ล็อกอินไม่ได้อยู่แล้ว (อีเมลไม่ใช่ของนักศึกษา)
                $user->email_verified_at ??= now();
                $user->save();

                return $user;
            });

            for ($n = 0; $n < $count; $n++) {
                [$slug, $title, $type, $amount, $deposit, $condition] = self::ITEMS[$n % count(self::ITEMS)]; // วนรายการเมื่อเกิน 40
                $round = intdiv($n, count(self::ITEMS)); // รอบที่วนซ้ำ (ใส่เลขต่อท้ายชื่อ)
                $rent = $type === ProductType::Rent->value;

                $product = new Product([
                    'category_id' => $categories[$slug] ?? $categories->first(), // หมวด (ไม่มีหมวดนี้ใช้หมวดแรก)
                    'title' => $title . ($round ? " #{$round}" : ''),
                    'description' => "สินค้าตัวอย่างสำหรับทดลองใช้เว็บ\nสภาพตามรูป นัดรับในมหาวิทยาลัยได้ ทักแชทมาสอบถามได้เลย",
                    'condition' => $condition,
                    'pickup_point' => self::PLACES[$n % count(self::PLACES)],
                    'type' => $type,
                    'price' => $rent ? null : $amount,
                    'rent_price_per_day' => $rent ? $amount : null,
                    'deposit' => $deposit,
                    // มูลค่าสินค้า (ของให้เช่า): ตั้งให้มัดจำตัวอย่างอยู่ในช่วงที่อนุญาต (มัดจำ = ครึ่งหนึ่งของมูลค่า)
                    'item_value' => $rent ? max($deposit * 2, $amount * 20) : null,
                    'status' => ProductStatus::Available,
                ]);
                $product->user_id = $sellers[$n % $sellers->count()]->id; // ผู้ขายวนกันไป
                $product->expires_at = now()->addDays(30 - ($n % 29)); // หมดอายุไม่พร้อมกัน
                $product->credits_paid = 0; // ข้อมูลตัวอย่าง ไม่หักเครดิต
                // วันที่ลงย้อนหลังกระจาย 0-13 วัน (ประมาณ 1 ใน 5 เป็นของวันนี้ ให้แถว "ลงใหม่วันนี้" มีของ)
                $product->created_at = $n % 5 === 0 ? now()->subMinutes($n * 7) : now()->subDays(1 + $n % 13)->subMinutes($n * 13);
                $product->save();

                // รูป SVG สีตามหมวด พร้อมชื่อสินค้า
                $path = self::IMAGE_DIR . "/{$product->id}.svg";
                Storage::disk('public')->put($path, $this->svg($product->title, self::COLORS[$slug] ?? '#64748b', $rent));
                $product->images()->create(['path' => $path, 'position' => 1]);
            }
        });

        $this->info("สร้างสินค้าตัวอย่าง {$count} ชิ้นแล้ว (ผู้ขายตัวอย่าง " . count(self::SELLERS) . ' คน) ลบได้ด้วย --remove');

        return self::SUCCESS;
    }

    // ลบข้อมูลตัวอย่างทั้งหมด (ผู้ขายตัวอย่าง + สินค้า + รูป + ข้อมูลที่ผูกอยู่ ถูกลบตาม foreign key)
    private function remove(): int
    {
        $users = User::where('email', 'like', '%@' . self::DOMAIN)->get();

        DB::transaction(function () use ($users) {
            Product::withTrashed()->whereIn('user_id', $users->modelKeys())->get()
                ->each(fn (Product $p) => $p->forceDelete()); // ลบจริง (ไม่ใช่ soft delete)
            $users->each(fn (User $u) => $u->delete());
        });
        Storage::disk('public')->deleteDirectory(self::IMAGE_DIR); // ลบรูปตัวอย่าง

        $this->info('ลบข้อมูลตัวอย่างแล้ว (ผู้ขาย ' . $users->count() . ' คน)');

        return self::SUCCESS;
    }

    // รูปสินค้าแบบ SVG: พื้นสีไล่เฉด + ป้าย ขาย/ให้เช่า + ชื่อสินค้า (ตัดบรรทัดคร่าวๆ)
    private function svg(string $title, string $color, bool $rent): string
    {
        // ต่อคำเป็นบรรทัด บรรทัดละไม่เกินประมาณ 16 ตัวอักษร (ไม่เกิน 4 บรรทัด)
        $lines = [];
        foreach (preg_split('/\s+/u', $title) as $word) {
            $last = count($lines) - 1;
            if ($last >= 0 && mb_strlen($lines[$last] . ' ' . $word) <= 16) {
                $lines[$last] .= ' ' . $word; // ต่อท้ายบรรทัดเดิม
            } else {
                $lines[] = $word; // ขึ้นบรรทัดใหม่
            }
        }
        $lines = array_slice($lines, 0, 4);
        $text = '';
        foreach ($lines as $i => $line) {
            $y = 300 + $i * 64;
            $text .= '<text x="400" y="' . $y . '" text-anchor="middle" font-size="48" font-weight="700" fill="#fff">' . e($line) . '</text>';
        }
        $badge = $rent ? 'ให้เช่า' : 'ขาย';

        return <<<SVG
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{$color}"/><stop offset="1" stop-color="#0f172a"/></linearGradient></defs>
  <rect width="800" height="800" fill="url(#g)"/>
  <rect x="40" y="40" width="190" height="76" rx="38" fill="#ffffff" opacity="0.9"/>
  <text x="135" y="92" text-anchor="middle" font-size="40" font-weight="700" fill="{$color}">{$badge}</text>
  {$text}
  <text x="400" y="740" text-anchor="middle" font-size="30" fill="#ffffff" opacity="0.7">สินค้าตัวอย่าง · SwapU</text>
</svg>
SVG;
    }
}
