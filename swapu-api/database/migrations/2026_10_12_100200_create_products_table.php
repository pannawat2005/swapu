<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('products', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('category_id')->constrained()->restrictOnDelete();
            $table->string('title', 150);
            $table->text('description')->nullable();
            $table->string('type', 10);                                  // sale | rent
            $table->unsignedInteger('price')->nullable();                // ราคาขาย (บาท) ใช้เมื่อ type = sale
            $table->unsignedInteger('rent_price_per_day')->nullable();   // ค่าเช่าต่อวัน (บาท) ใช้เมื่อ type = rent
            $table->unsignedInteger('deposit')->default(0);              // เงินมัดจำ (บาท)
            $table->string('status', 20)->default('available');          // available | pending | closed
            $table->softDeletes();
            $table->timestamps();

            $table->index(['status', 'type']);
            $table->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('products');
    }
};
