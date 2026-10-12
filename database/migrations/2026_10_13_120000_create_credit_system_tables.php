<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // ยอดเครดิตคงเหลือ (ตัวเลขนี้คือยอดจริง ประวัติทุกรายการอยู่ใน credit_transactions)
        Schema::table('users', function (Blueprint $table) {
            $table->unsignedInteger('credits')->default(0)->after('role');
        });

        // ประกาศมีอายุ (หมดอายุแล้วไม่แสดงในตลาดจนกว่าจะต่ออายุ) และจำว่าจ่ายเครดิตไปเท่าไหร่ในรอบนี้
        Schema::table('products', function (Blueprint $table) {
            $table->timestamp('expires_at')->nullable()->after('status');
            $table->unsignedInteger('credits_paid')->default(0)->after('expires_at');
            $table->index('expires_at');
        });

        // ประวัติเครดิต: + ได้รับ / - ใช้ไป
        Schema::create('credit_transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->integer('amount');
            $table->unsignedInteger('balance_after');
            $table->string('type', 20); // welcome | purchase | listing | upgrade | renewal | admin
            $table->foreignId('product_id')->nullable()->constrained()->nullOnDelete();
            $table->unsignedBigInteger('order_id')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('note', 200)->nullable();
            $table->timestamps();

            $table->index(['user_id', 'id']);
        });

        // อัตราเครดิตต่อประกาศ: มูลค่าสินค้าตั้งแต่ min_value ขึ้นไปใช้ credits เครดิต
        Schema::create('credit_tiers', function (Blueprint $table) {
            $table->id();
            $table->unsignedInteger('min_value')->unique();
            $table->unsignedSmallInteger('credits');
            $table->timestamps();
        });

        Schema::create('credit_packages', function (Blueprint $table) {
            $table->id();
            $table->string('name', 60);
            $table->unsignedInteger('credits');
            $table->unsignedInteger('price');           // บาท (จำนวนเต็ม)
            $table->boolean('is_active')->default(true);
            $table->unsignedSmallInteger('sort')->default(0);
            $table->timestamps();
        });

        Schema::create('credit_orders', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('package_id')->nullable()->constrained('credit_packages')->nullOnDelete();
            $table->string('package_name', 60);         // เก็บสำเนา แก้แพ็กเกจทีหลังไม่กระทบออเดอร์เดิม
            $table->unsignedInteger('credits');
            $table->unsignedInteger('amount');          // บาท
            $table->string('reference', 12)->unique();  // รหัสอ้างอิงให้ผู้ซื้อใส่โน้ตตอนโอน
            $table->string('status', 20)->default('pending'); // pending | approved | rejected | cancelled
            $table->string('slip_path')->nullable();    // ไฟล์ส่วนตัว
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->string('admin_note', 300)->nullable();
            $table->timestamps();

            $table->index(['user_id', 'status']);
            $table->index('status');
        });

        // ประกาศ/โปสเตอร์โปรโมชันที่เด้งตอนเข้าระบบ
        Schema::create('announcements', function (Blueprint $table) {
            $table->id();
            $table->string('title', 120);
            $table->text('body')->nullable();
            $table->string('image_path')->nullable();   // รูปโปสเตอร์ (disk public)
            $table->string('cta_label', 40)->nullable();
            $table->string('cta_url', 200)->nullable(); // เส้นทางในเว็บเท่านั้น เช่น /products/new
            $table->string('audience', 20)->default('all'); // all | new_users
            $table->unsignedSmallInteger('new_user_days')->nullable(); // audience = new_users: บัญชีอายุไม่เกินกี่วัน
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('ends_at')->nullable();
            $table->boolean('is_active')->default(true);
            $table->integer('priority')->default(0);
            $table->timestamps();
        });

        Schema::create('announcement_dismissals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('announcement_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->timestamps();

            $table->unique(['announcement_id', 'user_id']);
        });

        $this->seedDefaults();
    }

    // ค่าเริ่มต้น (แอดมินแก้ได้ทั้งหมดจากหน้าจัดการ): ราคาแพ็กเกจเป็นค่าสมมติ ต้องปรับให้ตรงกับที่ต้องการขายจริง
    private function seedDefaults(): void
    {
        $now = now();

        foreach ([[0, 1], [500, 2], [2000, 4], [10000, 8], [50000, 15]] as [$min, $credits]) {
            DB::table('credit_tiers')->insert(['min_value' => $min, 'credits' => $credits, 'created_at' => $now, 'updated_at' => $now]);
        }

        foreach ([['แพ็กเล็ก', 10, 20, 1], ['แพ็กกลาง', 30, 50, 2], ['แพ็กใหญ่', 100, 150, 3]] as [$name, $credits, $price, $sort]) {
            DB::table('credit_packages')->insert([
                'name' => $name, 'credits' => $credits, 'price' => $price, 'sort' => $sort,
                'is_active' => true, 'created_at' => $now, 'updated_at' => $now,
            ]);
        }

        // ประกาศเดิมที่มีอยู่แล้วฟรี 30 วันนับจากวันนี้ (หลังจากนั้นต่ออายุด้วยเครดิต)
        DB::table('products')->whereNull('expires_at')->update(['expires_at' => $now->copy()->addDays(30)]);

        // บัญชีที่มีอยู่แล้วได้เครดิตต้อนรับเท่ากับผู้สมัครใหม่
        $welcome = (int) env('WELCOME_CREDITS', 30);
        foreach (DB::table('users')->get(['id']) as $user) {
            DB::table('users')->where('id', $user->id)->update(['credits' => $welcome]);
            DB::table('credit_transactions')->insert([
                'user_id' => $user->id, 'amount' => $welcome, 'balance_after' => $welcome, 'type' => 'welcome',
                'note' => 'เครดิตต้อนรับ', 'created_at' => $now, 'updated_at' => $now,
            ]);
        }

        DB::table('announcements')->insert([
            'title' => 'สมัครใหม่ รับฟรี 30 เครดิต!',
            'body' => "ลงขายหรือให้เช่าของที่ไม่ได้ใช้ได้เลย ฟรี 30 เครดิต\nประกาศชิ้นเล็กใช้ 1 เครดิต ชิ้นใหญ่ใช้เครดิตมากขึ้นตามมูลค่า",
            'cta_label' => 'ลงประกาศเลย',
            'cta_url' => '/products/new',
            'audience' => 'new_users',
            'new_user_days' => 7,
            'is_active' => true,
            'priority' => 0,
            'created_at' => $now,
            'updated_at' => $now,
        ]);
    }

    public function down(): void
    {
        Schema::dropIfExists('announcement_dismissals');
        Schema::dropIfExists('announcements');
        Schema::dropIfExists('credit_orders');
        Schema::dropIfExists('credit_packages');
        Schema::dropIfExists('credit_tiers');
        Schema::dropIfExists('credit_transactions');
        Schema::table('products', function (Blueprint $table) {
            $table->dropIndex(['expires_at']);
            $table->dropColumn(['expires_at', 'credits_paid']);
        });
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('credits');
        });
    }
};
