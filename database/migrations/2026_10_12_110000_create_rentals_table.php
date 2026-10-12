<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('rentals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->foreignId('renter_id')->constrained('users')->cascadeOnDelete();
            $table->date('start_date');
            $table->date('end_date');                       // นับรวมวันคืน (inclusive)
            $table->unsignedSmallInteger('days');
            // เก็บราคา ณ วันที่ขอจอง แก้ราคาสินค้าทีหลังไม่กระทบรายการเดิม
            $table->unsignedInteger('price_per_day');
            $table->unsignedInteger('rent_total');
            $table->unsignedInteger('deposit');
            $table->unsignedInteger('total_amount');        // rent_total + deposit
            $table->string('status', 20)->default('pending');
            $table->timestamps();

            $table->index(['product_id', 'status', 'start_date', 'end_date']);
            $table->index(['renter_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('rentals');
    }
};
