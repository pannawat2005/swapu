<?php

// ============================================================================
// ไฟล์: swapu-api/database/migrations/2026_11_28_150000_add_item_value_and_deposit_tiers.php
// หน้าที่: ช่วงเงินมัดจำของของให้เช่า
//         - products.item_value = มูลค่าสินค้า (ราคาของจริง) ของให้เช่า ใช้คิดช่วงมัดจำและเครดิตที่ใช้ลงประกาศ
//         - ตาราง deposit_tiers = มัดจำต่ำสุด/สูงสุด (% ของมูลค่า) ตามขั้นมูลค่า แอดมินแก้ได้ที่ /admin/pricing
// ============================================================================

use Illuminate\Database\Migrations\Migration; // คลาสแม่ของ migration
use Illuminate\Database\Schema\Blueprint; // ตัวกำหนดคอลัมน์
use Illuminate\Support\Facades\DB; // ใส่ข้อมูลเริ่มต้น
use Illuminate\Support\Facades\Schema; // จัดการตาราง

return new class extends Migration
{
    public function up(): void
    {
        // มูลค่าสินค้าของของให้เช่า (ของเก่าที่ลงไว้แล้วเป็น null จนกว่าจะแก้ประกาศ)
        Schema::table('products', function (Blueprint $table) {
            $table->unsignedInteger('item_value')->nullable()->after('deposit');
        });

        // ช่วงมัดจำตามขั้นมูลค่า
        Schema::create('deposit_tiers', function (Blueprint $table) {
            $table->id();
            $table->unsignedInteger('min_value')->unique(); // มูลค่าตั้งแต่ (บาท)
            $table->unsignedTinyInteger('min_percent'); // มัดจำต่ำสุด (% ของมูลค่า)
            $table->unsignedTinyInteger('max_percent'); // มัดจำสูงสุด (% ของมูลค่า)
            $table->timestamps();
        });

        // ค่าเริ่มต้น: ต่ำกว่า 1,000 = 0-100%, 1,000-4,999 = 20-100%, 5,000 ขึ้นไป = 30-100%
        DB::table('deposit_tiers')->insert([
            ['min_value' => 0, 'min_percent' => 0, 'max_percent' => 100, 'created_at' => now(), 'updated_at' => now()],
            ['min_value' => 1000, 'min_percent' => 20, 'max_percent' => 100, 'created_at' => now(), 'updated_at' => now()],
            ['min_value' => 5000, 'min_percent' => 30, 'max_percent' => 100, 'created_at' => now(), 'updated_at' => now()],
        ]);
    }

    public function down(): void
    {
        Schema::dropIfExists('deposit_tiers');
        Schema::table('products', function (Blueprint $table) {
            $table->dropColumn('item_value');
        });
    }
};
