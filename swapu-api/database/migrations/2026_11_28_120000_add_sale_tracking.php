<?php

// ============================================================================
// ไฟล์: swapu-api/database/migrations/2026_11_28_120000_add_sale_tracking.php
// หน้าที่: เพิ่มข้อมูลสำหรับประวัติการซื้อขาย
//         - products.sold_at = วันเวลาที่ปิดการขาย (ของที่ขายไปก่อนหน้านี้ใช้ updated_at แทน)
//         - conversations.purchase_requested_at = ผู้ซื้อกด "ขอซื้อ" ในห้องนี้เมื่อไร (null = ไม่ได้ขอ/ยกเลิกแล้ว)
// ============================================================================

use Illuminate\Database\Migrations\Migration; // คลาสแม่ของ migration
use Illuminate\Database\Schema\Blueprint; // ตัวกำหนดคอลัมน์
use Illuminate\Support\Facades\DB; // query ตรงๆ
use Illuminate\Support\Facades\Schema; // จัดการตาราง

return new class extends Migration
{
    public function up(): void
    {
        // วันที่ขาย
        Schema::table('products', function (Blueprint $table) {
            $table->timestamp('sold_at')->nullable()->after('buyer_id');
        });
        // คำขอซื้อในห้องแชท
        Schema::table('conversations', function (Blueprint $table) {
            $table->timestamp('purchase_requested_at')->nullable()->after('buyer_id');
        });

        // ของขายที่ปิดไปแล้ว: ไม่มีวันที่ขายจริง ใช้เวลาแก้ไขครั้งล่าสุดแทน
        DB::table('products')->where('type', 'sale')->where('status', 'closed')->whereNull('sold_at')
            ->update(['sold_at' => DB::raw('updated_at')]);
    }

    public function down(): void
    {
        Schema::table('conversations', function (Blueprint $table) {
            $table->dropColumn('purchase_requested_at');
        });
        Schema::table('products', function (Blueprint $table) {
            $table->dropColumn('sold_at');
        });
    }
};
