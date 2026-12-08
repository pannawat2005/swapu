<?php

// ============================================================================
// ไฟล์: swapu-api/app/Http/Requests/ProductRequest.php
// หน้าที่: ตรวจข้อมูลประกาศตอนลงใหม่/แก้ไข (ชื่อ, หมวด, ประเภท, ราคา, สภาพ, จุดนัดรับ, สถานะ) ข้อความ error ภาษาไทย
// ใช้ที่: ProductController::store และ ProductController::update
// ============================================================================

namespace App\Http\Requests; // ที่อยู่ของคลาส

use App\Enums\ProductCondition; // enum สภาพ
use App\Enums\ProductStatus; // enum สถานะ
use App\Enums\ProductType; // enum ประเภท
use App\Services\DepositRules; // ช่วงมัดจำตามมูลค่าสินค้า
use Illuminate\Foundation\Http\FormRequest; // คลาสแม่
use Illuminate\Validation\Rule; // กฎตรวจข้อมูล
use Illuminate\Validation\Validator; // ตัวตรวจ (ใช้ใน after)

class ProductRequest extends FormRequest
{
    private const MAX_MONEY = 10_000_000; // เงินสูงสุด 10 ล้านบาท

    public function authorize(): bool
    {
        return true; // สิทธิ์แก้ไข/ลบตรวจใน ProductPolicy
    }

    // ชื่อช่องภาษาไทย (แทน :attribute)
    public function attributes(): array
    {
        return [
            'title' => 'ชื่อสินค้า',
            'description' => 'รายละเอียด',
            'condition' => 'สภาพสินค้า',
            'pickup_point' => 'จุดนัดรับ',
            'category_id' => 'หมวดหมู่',
            'type' => 'ประเภท',
            'price' => 'ราคาขาย',
            'rent_price_per_day' => 'ค่าเช่าต่อวัน',
            'deposit' => 'เงินมัดจำ',
            'item_value' => 'มูลค่าสินค้า',
            'status' => 'สถานะ',
        ];
    }

    // ข้อความ error ภาษาไทย
    public function messages(): array
    {
        return [
            'required' => 'กรุณาระบุ:attribute',
            'string' => ':attributeไม่ถูกต้อง',
            'integer' => ':attributeต้องเป็นตัวเลขจำนวนเต็ม',
            'max' => ':attributeต้องไม่เกิน :max',
            'min' => ':attributeต้องไม่น้อยกว่า :min',
            'exists' => ':attributeไม่ถูกต้อง',
            'enum' => ':attributeไม่ถูกต้อง',
            'prohibited' => 'ไม่อนุญาตให้ระบุ:attribute',
        ];
    }

    // ต้องกรอกมูลค่าสินค้าไหม (เฉพาะของให้เช่า)
    private function itemValueRequired($product, bool $typeChanged): bool
    {
        if ($product === null || $typeChanged) {
            return true; // ลงใหม่ หรือเปลี่ยนจากขายเป็นให้เช่า
        }

        // ประกาศเก่าที่ยังไม่มีมูลค่า: ขอให้กรอกเมื่อบันทึกจากฟอร์มแก้ไข (ส่ง title มา) ไม่ใช่ตอนแค่เปลี่ยนสถานะ
        return $product->item_value === null && $this->has('title');
    }

    // ตรวจเพิ่มหลังกฎปกติผ่าน: มัดจำของของให้เช่าต้องอยู่ในช่วงตามมูลค่าสินค้า (ตาราง deposit_tiers)
    public function after(): array
    {
        return [function (Validator $validator) {
            if ($validator->errors()->isNotEmpty()) {
                return; // มี error อื่นอยู่แล้ว ไม่ต้องตรวจซ้อน
            }
            $product = $this->route('product');
            $type = $this->input('type', $product?->type->value);
            if ($type !== ProductType::Rent->value) {
                return; // ของขายไม่มีมัดจำ
            }

            $value = (int) $this->input('item_value', $product?->item_value); // มูลค่า (ที่ส่งมา หรือค่าเดิม)
            if ($value <= 0) {
                return; // ประกาศเก่าที่ยังไม่มีมูลค่า: ยังไม่ตรวจ
            }
            $deposit = (int) $this->input('deposit', $product?->deposit ?? 0); // มัดจำ (ที่ส่งมา หรือค่าเดิม)
            $range = app(DepositRules::class)->rangeFor($value);

            if ($deposit < $range['min'] || $deposit > $range['max']) {
                $validator->errors()->add('deposit', sprintf(
                    'มัดจำต้องอยู่ระหว่าง ฿%s – ฿%s (%d–%d%% ของมูลค่าสินค้า ฿%s)',
                    number_format($range['min']), number_format($range['max']),
                    $range['min_percent'], $range['max_percent'], number_format($value),
                ));
            }
        }];
    }

    // กฎตรวจข้อมูล
    public function rules(): array
    {
        $product = $this->route('product'); // สินค้าเดิม (มีเฉพาะตอนแก้ไข)
        $update = $product !== null; // โหมดแก้ไขไหม

        $type = $this->input('type', $product?->type->value); // ประเภทที่จะใช้
        $typeChanged = $update && $this->has('type') && $type !== $product->type->value; // เปลี่ยนประเภทไหม

        // สร้างใหม่ หรือเปลี่ยนประเภท ต้องกรอกราคาของประเภทใหม่ครบ
        $base = $update ? 'sometimes' : 'required'; // แก้ไข = ส่งเฉพาะช่องที่แก้ได้
        $priceRule = ($update && ! $typeChanged) ? 'sometimes' : 'required';

        return [
            'title' => [$base, 'string', 'max:150'], // ชื่อ ไม่เกิน 150 ตัว
            'description' => ['nullable', 'string', 'max:5000'], // รายละเอียด ไม่บังคับ
            'condition' => ['nullable', Rule::enum(ProductCondition::class)], // สภาพ ไม่บังคับ
            'pickup_point' => ['nullable', 'string', 'max:100'], // จุดนัดรับ ไม่บังคับ
            'category_id' => [$base, 'integer', Rule::exists('categories', 'id')], // หมวดต้องมีจริง
            'type' => [$base, Rule::enum(ProductType::class)], // sale / rent
            // ราคาขาย: บังคับเฉพาะประเภทขาย
            'price' => $type === ProductType::Sale->value
                ? [$priceRule, 'integer', 'min:0', 'max:' . self::MAX_MONEY]
                : ['nullable'],
            // ค่าเช่าต่อวัน: บังคับเฉพาะประเภทเช่า (อย่างน้อย 1 บาท)
            'rent_price_per_day' => $type === ProductType::Rent->value
                ? [$priceRule, 'integer', 'min:1', 'max:' . self::MAX_MONEY]
                : ['nullable'],
            'deposit' => ['nullable', 'integer', 'min:0', 'max:' . self::MAX_MONEY], // มัดจำ ไม่บังคับ
            // มูลค่าสินค้า (ของให้เช่า): บังคับตอนลงใหม่/เปลี่ยนเป็นให้เช่า และตอนแก้ประกาศเก่าที่ยังไม่มีมูลค่าจากฟอร์มเต็ม
            'item_value' => $type === ProductType::Rent->value
                ? [$this->itemValueRequired($product, $typeChanged) ? 'required' : 'sometimes', 'integer', 'min:1', 'max:' . self::MAX_MONEY]
                : ['nullable'],
            'status' => $update ? ['sometimes', Rule::enum(ProductStatus::class)] : ['prohibited'], // สถานะ: แก้ได้เฉพาะตอนแก้ไข
        ];
    }
}
