<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // ห้องแชท 1 ห้อง = สินค้า 1 ชิ้น + ผู้ซื้อ 1 คน (ผู้ขายคือเจ้าของสินค้า)
        Schema::create('conversations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->foreignId('buyer_id')->constrained('users')->cascadeOnDelete();
            $table->timestamp('last_message_at')->nullable();
            // id ข้อความล่าสุดที่แต่ละฝ่ายอ่านแล้ว (ใช้นับข้อความที่ยังไม่อ่าน)
            $table->unsignedBigInteger('buyer_read_id')->default(0);
            $table->unsignedBigInteger('seller_read_id')->default(0);
            $table->timestamps();

            $table->unique(['product_id', 'buyer_id']);
            $table->index('last_message_at');
        });

        Schema::create('messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('conversation_id')->constrained()->cascadeOnDelete();
            $table->foreignId('sender_id')->constrained('users')->cascadeOnDelete();
            $table->string('type', 10);                 // text | image | slip | system
            $table->text('body')->nullable();
            $table->string('file_path')->nullable();    // ไฟล์ส่วนตัว (disk local) เปิดดูผ่าน API ที่ตรวจสิทธิ์เท่านั้น
            $table->timestamp('confirmed_at')->nullable(); // สลิปที่ผู้ขายยืนยันว่าได้รับเงินแล้ว
            $table->timestamps();

            $table->index(['conversation_id', 'id']);
        });

        // ผู้ซื้อที่ผู้ขายกด "ขายให้คนนี้" (ทำให้รีวิวการขายได้)
        Schema::table('products', function (Blueprint $table) {
            $table->foreignId('buyer_id')->nullable()->after('user_id')->constrained('users')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->dropConstrainedForeignId('buyer_id');
        });
        Schema::dropIfExists('messages');
        Schema::dropIfExists('conversations');
    }
};
