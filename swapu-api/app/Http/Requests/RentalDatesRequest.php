<?php

// ============================================================================
// ไฟล์: swapu-api/app/Http/Requests/RentalDatesRequest.php
// หน้าที่: ตรวจวันเช่าที่ส่งมา (start_date, end_date) — รูปแบบวันที่, ไม่ย้อนหลัง, วันคืนไม่ก่อนวันเริ่ม, ไม่เกิน 30 วัน
// ใช้ที่: RentalController::quote และ RentalController::store
// ============================================================================

namespace App\Http\Requests; // ที่อยู่ของคลาส

use App\Services\RentalService; // ใช้ today() และ MAX_DAYS
use Illuminate\Foundation\Http\FormRequest; // คลาสแม่ของ FormRequest

class RentalDatesRequest extends FormRequest
{
    // ทุกคนที่ล็อกอินส่งได้ (สิทธิ์ตรวจใน Controller)
    public function authorize(): bool
    {
        return true;
    }

    // ชื่อช่องภาษาไทย (ใช้แทน :attribute ในข้อความ error)
    public function attributes(): array
    {
        return ['start_date' => 'วันที่เริ่มเช่า', 'end_date' => 'วันที่คืนของ'];
    }

    // ข้อความ error ภาษาไทย
    public function messages(): array
    {
        return [
            'required' => 'กรุณาเลือก:attribute',
            'date_format' => ':attributeไม่ถูกต้อง',
            'end_date.after_or_equal' => 'วันที่คืนของต้องไม่ก่อนวันที่เริ่มเช่า',
        ];
    }

    // กฎตรวจข้อมูล
    public function rules(): array
    {
        return [
            // วันเริ่ม: ต้องมี, รูปแบบ YYYY-MM-DD, ไม่ย้อนหลัง
            'start_date' => [
                'required', 'date_format:Y-m-d',
                function (string $attribute, mixed $value, \Closure $fail) {
                    // ก่อนวันนี้ (เวลาไทย) = ย้อนหลัง
                    if ($value < RentalService::today()) {
                        $fail('เลือกวันที่ย้อนหลังไม่ได้');
                    }
                },
            ],
            // วันคืน: ต้องมี, รูปแบบ YYYY-MM-DD, ไม่ก่อนวันเริ่ม, รวมไม่เกิน 30 วัน
            'end_date' => [
                'required', 'date_format:Y-m-d', 'after_or_equal:start_date',
                function (string $attribute, mixed $value, \Closure $fail) {
                    $start = $this->input('start_date'); // วันเริ่ม
                    // วันเริ่มถูกรูปแบบ และวันคืนไม่ก่อนวันเริ่ม
                    if (is_string($start) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $start) && $value >= $start) {
                        $days = (int) round(abs(\Carbon\Carbon::parse($start)->diffInDays(\Carbon\Carbon::parse($value)))) + 1; // นับวัน (รวมวันแรกและวันสุดท้าย)
                        // เกินจำนวนวันสูงสุด
                        if ($days > RentalService::MAX_DAYS) {
                            $fail('เช่าได้ไม่เกิน ' . RentalService::MAX_DAYS . ' วันต่อครั้ง');
                        }
                    }
                },
            ],
        ];
    }
}
