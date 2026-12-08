<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// จำนวนผู้เข้าชมประกาศ (นับคนละครั้งต่อวัน ไม่นับเจ้าของ/แอดมิน) เริ่มนับจากวันที่เพิ่มคอลัมน์นี้
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->unsignedInteger('view_count')->default(0)->after('status');
        });
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->dropColumn('view_count');
        });
    }
};
