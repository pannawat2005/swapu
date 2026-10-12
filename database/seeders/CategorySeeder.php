<?php

namespace Database\Seeders;

use App\Models\Category;
use Illuminate\Database\Seeder;

class CategorySeeder extends Seeder
{
    /** รันซ้ำได้ ไม่สร้างหมวดซ้ำ */
    public function run(): void
    {
        $categories = [
            'books' => 'หนังสือและเอกสาร',
            'study-supplies' => 'อุปกรณ์การเรียน',
            'electronics' => 'อุปกรณ์ไฟฟ้าและอิเล็กทรอนิกส์',
            'clothing' => 'เครื่องแต่งกาย',
            'furniture' => 'เฟอร์นิเจอร์และของใช้ในห้อง',
            'other' => 'อื่นๆ',
        ];

        foreach ($categories as $slug => $name) {
            Category::updateOrCreate(['slug' => $slug], ['name' => $name]);
        }
    }
}
