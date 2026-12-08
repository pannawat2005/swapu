<?php

// ============================================================================
// ไฟล์: swapu-api/app/Http/Resources/CreditOrderResource.php
// หน้าที่: แปลงออเดอร์ซื้อเครดิตเป็น JSON (เลขอ้างอิง, แพ็กเกจ, ยอด, สถานะ, มีสลิปไหม, ข้อมูล QR พร้อมเพย์)
// ใช้ที่: CreditController, Admin\CreditOrderController — หน้าเว็บ /credits, /credits/orders/:id, /admin/orders
// ============================================================================

namespace App\Http\Resources; // ที่อยู่ของคลาส

use App\Models\CreditOrder; // Model ออเดอร์
use App\Support\PromptPay; // ตัวสร้างข้อความ QR พร้อมเพย์
use Illuminate\Http\Request; // คำขอ HTTP
use Illuminate\Http\Resources\Json\JsonResource; // คลาสแม่ของ Resource
use InvalidArgumentException; // error เลขพร้อมเพย์ผิดรูปแบบ

/** @mixin \App\Models\CreditOrder */
class CreditOrderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id, // รหัส
            'reference' => $this->reference, // เลขอ้างอิง
            'package_name' => $this->package_name, // ชื่อแพ็กเกจ (ณ ตอนซื้อ)
            'credits' => $this->credits, // จำนวนเครดิต
            'amount' => $this->amount, // ยอดเงิน
            'status' => $this->status, // สถานะ
            'has_slip' => $this->slip_path !== null, // แนบสลิปแล้วไหม
            'admin_note' => $this->admin_note, // โน้ตของแอดมิน
            'created_at' => $this->created_at, // วันที่สั่ง
            'reviewed_at' => $this->reviewed_at, // วันที่แอดมินตรวจ
            // ข้อมูลผู้ซื้อ (เฉพาะเมื่อโหลด user มา เช่นหน้าแอดมิน)
            'user' => $this->whenLoaded('user', fn () => [
                'id' => $this->user->id,
                'name' => $this->user->name,
                'email' => $this->user->email,
            ]),
            // ข้อมูลจ่ายเงิน (QR พร้อมเพย์) ให้เจ้าของออเดอร์เห็นเฉพาะตอนที่ยังรอชำระ/รอตรวจ
            'payment' => $this->status === CreditOrder::PENDING && $request->user()?->id === $this->user_id
                ? $this->payment()
                : null,
        ];
    }

    // สร้างข้อมูล QR พร้อมเพย์ของออเดอร์นี้
    private function payment(): array
    {
        $id = config('swapu.promptpay_id'); // เลขพร้อมเพย์ (PROMPTPAY_ID ใน .env)

        try {
            $payload = $id ? PromptPay::payload($id, $this->amount) : null; // ข้อความ QR พร้อมยอดเงิน
        } catch (InvalidArgumentException) {
            $payload = null; // เลขพร้อมเพย์ใน .env ไม่ถูกรูปแบบ
        }

        return [
            'configured' => $payload !== null, // พร้อมใช้ไหม
            'payload' => $payload, // ข้อความ QR
            'account_name' => config('swapu.promptpay_name'), // ชื่อบัญชี
            'amount' => $this->amount, // ยอดเงิน
        ];
    }
}
