<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    // รีวิวผูกกับรายการเช่า (rental_id) หรือกับสินค้าที่ขายแล้ว (product_id) อย่างใดอย่างหนึ่ง
    public function up(): void
    {
        Schema::table('reviews', function (Blueprint $table) {
            $table->unsignedBigInteger('rental_id')->nullable()->change();
            $table->foreignId('product_id')->nullable()->after('rental_id')->constrained()->cascadeOnDelete();
            $table->unique(['product_id', 'reviewer_id']);
        });
    }

    public function down(): void
    {
        Schema::table('reviews', function (Blueprint $table) {
            $table->dropUnique(['product_id', 'reviewer_id']);
            $table->dropConstrainedForeignId('product_id');
        });
    }
};
