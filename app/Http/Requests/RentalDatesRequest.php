<?php

namespace App\Http\Requests;

use App\Services\RentalService;
use Illuminate\Foundation\Http\FormRequest;

class RentalDatesRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function attributes(): array
    {
        return ['start_date' => 'วันที่เริ่มเช่า', 'end_date' => 'วันที่คืนของ'];
    }

    public function messages(): array
    {
        return [
            'required' => 'กรุณาเลือก:attribute',
            'date_format' => ':attributeไม่ถูกต้อง',
            'end_date.after_or_equal' => 'วันที่คืนของต้องไม่ก่อนวันที่เริ่มเช่า',
        ];
    }

    public function rules(): array
    {
        return [
            'start_date' => [
                'required', 'date_format:Y-m-d',
                function (string $attribute, mixed $value, \Closure $fail) {
                    if ($value < RentalService::today()) {
                        $fail('เลือกวันที่ย้อนหลังไม่ได้');
                    }
                },
            ],
            'end_date' => [
                'required', 'date_format:Y-m-d', 'after_or_equal:start_date',
                function (string $attribute, mixed $value, \Closure $fail) {
                    $start = $this->input('start_date');
                    if (is_string($start) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $start) && $value >= $start) {
                        $days = (int) round(abs(\Carbon\Carbon::parse($start)->diffInDays(\Carbon\Carbon::parse($value)))) + 1;
                        if ($days > RentalService::MAX_DAYS) {
                            $fail('เช่าได้ไม่เกิน ' . RentalService::MAX_DAYS . ' วันต่อครั้ง');
                        }
                    }
                },
            ],
        ];
    }
}
