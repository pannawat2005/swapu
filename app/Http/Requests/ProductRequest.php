<?php

namespace App\Http\Requests;

use App\Enums\ProductStatus;
use App\Enums\ProductType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ProductRequest extends FormRequest
{
    private const MAX_MONEY = 10_000_000;

    public function authorize(): bool
    {
        return true; // สิทธิ์แก้ไข/ลบตรวจใน ProductPolicy
    }

    public function rules(): array
    {
        $product = $this->route('product');
        $update = $product !== null;

        $type = $this->input('type', $product?->type->value);
        $typeChanged = $update && $this->has('type') && $type !== $product->type->value;

        // สร้างใหม่ หรือเปลี่ยนประเภท ต้องกรอกราคาของประเภทใหม่ครบ
        $base = $update ? 'sometimes' : 'required';
        $priceRule = ($update && ! $typeChanged) ? 'sometimes' : 'required';

        return [
            'title' => [$base, 'string', 'max:150'],
            'description' => ['nullable', 'string', 'max:5000'],
            'category_id' => [$base, 'integer', Rule::exists('categories', 'id')],
            'type' => [$base, Rule::enum(ProductType::class)],
            'price' => $type === ProductType::Sale->value
                ? [$priceRule, 'integer', 'min:0', 'max:' . self::MAX_MONEY]
                : ['nullable'],
            'rent_price_per_day' => $type === ProductType::Rent->value
                ? [$priceRule, 'integer', 'min:1', 'max:' . self::MAX_MONEY]
                : ['nullable'],
            'deposit' => ['nullable', 'integer', 'min:0', 'max:' . self::MAX_MONEY],
            'status' => $update ? ['sometimes', Rule::enum(ProductStatus::class)] : ['prohibited'],
        ];
    }
}
