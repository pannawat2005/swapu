<?php

namespace App\Support;

use InvalidArgumentException;

/**
 * สร้างข้อความ QR พร้อมเพย์ (EMV QR / Thai QR Payment) ใส่ยอดเงินให้ ผู้ซื้อสแกนด้วยแอปธนาคารแล้วจ่ายตรงเข้าบัญชีผู้รับ
 * รองรับเบอร์มือถือ (10 หลัก ขึ้นต้น 0), เลขบัตรประชาชน/เลขผู้เสียภาษี (13 หลัก) และ e-Wallet (15 หลัก)
 */
class PromptPay
{
    public static function payload(string $target, int|float|null $amount = null): string
    {
        $digits = preg_replace('/\D/', '', $target) ?? '';

        if (strlen($digits) === 10 && $digits[0] === '0') {
            $sub = '01';
            $account = '0066' . substr($digits, 1);   // มือถือ: รหัสประเทศ 0066 + เบอร์ไม่รวม 0 นำหน้า
        } elseif (strlen($digits) === 13) {
            $sub = '02';
            $account = $digits;
        } elseif (strlen($digits) === 15) {
            $sub = '03';
            $account = $digits;
        } else {
            throw new InvalidArgumentException('เลขพร้อมเพย์ต้องเป็นเบอร์มือถือ 10 หลัก เลข 13 หลัก หรือ e-Wallet 15 หลัก');
        }

        $merchant = self::tlv('00', 'A000000677010111') . self::tlv($sub, $account);

        $data = self::tlv('00', '01')
            . self::tlv('01', $amount ? '12' : '11')       // 12 = QR ใช้ครั้งเดียวพร้อมยอด, 11 = ใช้ซ้ำได้
            . self::tlv('29', $merchant)
            . self::tlv('53', '764')                       // สกุลเงิน THB
            . ($amount ? self::tlv('54', number_format((float) $amount, 2, '.', '')) : '')
            . self::tlv('58', 'TH')
            . '6304';

        return $data . self::crc16($data);
    }

    private static function tlv(string $tag, string $value): string
    {
        return $tag . str_pad((string) strlen($value), 2, '0', STR_PAD_LEFT) . $value;
    }

    /** CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF) เป็นเลขฐานสิบหก 4 หลักตัวพิมพ์ใหญ่ */
    public static function crc16(string $data): string
    {
        $crc = 0xFFFF;
        foreach (str_split($data) as $char) {
            $crc ^= ord($char) << 8;
            for ($i = 0; $i < 8; $i++) {
                $crc = ($crc & 0x8000) ? (($crc << 1) ^ 0x1021) : ($crc << 1);
                $crc &= 0xFFFF;
            }
        }

        return strtoupper(str_pad(dechex($crc), 4, '0', STR_PAD_LEFT));
    }
}
