<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// เหตุผลที่ผู้ดูแลระบบลบประกาศ / ระงับบัญชี (บังคับกรอกในหน้าแอดมิน และส่งแจ้งเตือนให้เจ้าของ)
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->string('removed_reason', 500)->nullable()->after('deleted_at');
            $table->foreignId('removed_by')->nullable()->after('removed_reason')->constrained('users')->nullOnDelete();
        });

        Schema::table('users', function (Blueprint $table) {
            $table->string('suspended_reason', 500)->nullable()->after('suspended_at');
        });
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->dropConstrainedForeignId('removed_by');
            $table->dropColumn('removed_reason');
        });

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('suspended_reason');
        });
    }
};
