<?php

namespace App\Http\Resources;

use App\Models\CreditOrder;
use App\Support\PromptPay;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use InvalidArgumentException;

/** @mixin \App\Models\CreditOrder */
class CreditOrderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'reference' => $this->reference,
            'package_name' => $this->package_name,
            'credits' => $this->credits,
            'amount' => $this->amount,
            'status' => $this->status,
            'has_slip' => $this->slip_path !== null,
            'admin_note' => $this->admin_note,
            'created_at' => $this->created_at,
            'reviewed_at' => $this->reviewed_at,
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

    private function payment(): array
    {
        $id = config('swapu.promptpay_id');

        try {
            $payload = $id ? PromptPay::payload($id, $this->amount) : null;
        } catch (InvalidArgumentException) {
            $payload = null; // เลขพร้อมเพย์ใน .env ไม่ถูกรูปแบบ
        }

        return [
            'configured' => $payload !== null,
            'payload' => $payload,
            'account_name' => config('swapu.promptpay_name'),
            'amount' => $this->amount,
        ];
    }
}
