<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->string('condition', 20)->nullable()->after('description');    // new|like_new|good|fair|worn
            $table->string('pickup_point', 100)->nullable()->after('condition');  // จุดนัดรับ (ข้อความอิสระ)
        });
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->dropColumn(['condition', 'pickup_point']);
        });
    }
};
