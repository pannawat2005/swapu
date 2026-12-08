<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    // 'conversation' ยาว 12 ตัวอักษร เกินความกว้างเดิม (10) ที่ MySQL จะปฏิเสธ (SQLite ในเทสต์ไม่บังคับความยาว)
    public function up(): void
    {
        Schema::table('reports', function (Blueprint $table) {
            $table->string('target_type', 20)->change();
        });
    }

    public function down(): void
    {
        Schema::table('reports', function (Blueprint $table) {
            $table->string('target_type', 10)->change();
        });
    }
};
