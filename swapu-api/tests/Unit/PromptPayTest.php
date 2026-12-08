<?php

namespace Tests\Unit;

use App\Support\PromptPay;
use InvalidArgumentException;
use PHPUnit\Framework\TestCase;

class PromptPayTest extends TestCase
{
    /** แยก TLV ระดับบนสุดออกมาเป็น [tag => value] */
    private function parse(string $payload): array
    {
        $out = [];
        for ($i = 0; $i < strlen($payload);) {
            $tag = substr($payload, $i, 2);
            $len = (int) substr($payload, $i + 2, 2);
            $out[$tag] = substr($payload, $i + 4, $len);
            $i += 4 + $len;
        }

        return $out;
    }

    public function test_crc16_matches_the_standard_ccitt_false_test_vector(): void
    {
        $this->assertSame('29B1', PromptPay::crc16('123456789'));
    }

    public function test_mobile_number_payload_with_amount(): void
    {
        $payload = PromptPay::payload('081-234-5678', 50);
        $tlv = $this->parse($payload);

        $this->assertSame('01', $tlv['00']);
        $this->assertSame('12', $tlv['01']);                       // QR ใช้ครั้งเดียวพร้อมยอด
        $this->assertSame('764', $tlv['53']);
        $this->assertSame('50.00', $tlv['54']);
        $this->assertSame('TH', $tlv['58']);

        $merchant = $this->parse($tlv['29']);
        $this->assertSame('A000000677010111', $merchant['00']);
        $this->assertSame('0066812345678', $merchant['01']);       // 0 นำหน้าถูกแทนด้วย 0066
        $this->assertSame(13, strlen($merchant['01']));
    }

    public function test_the_trailing_crc_verifies(): void
    {
        $payload = PromptPay::payload('0812345678', 123.5);
        $body = substr($payload, 0, -4);

        $this->assertStringEndsWith('6304' . PromptPay::crc16($body), $payload);
        $this->assertSame('123.50', $this->parse($payload)['54']);
        $this->assertSame(substr($payload, -4), PromptPay::crc16(substr($payload, 0, -4)));
    }

    public function test_national_id_and_ewallet_use_their_own_sub_tags(): void
    {
        $id = $this->parse($this->parse(PromptPay::payload('1234567890123', 10))['29']);
        $this->assertSame('1234567890123', $id['02']);

        $wallet = $this->parse($this->parse(PromptPay::payload('123456789012345', 10))['29']);
        $this->assertSame('123456789012345', $wallet['03']);
    }

    public function test_payload_without_an_amount_is_a_reusable_qr(): void
    {
        $tlv = $this->parse(PromptPay::payload('0812345678'));

        $this->assertSame('11', $tlv['01']);
        $this->assertArrayNotHasKey('54', $tlv);
    }

    public function test_invalid_targets_are_rejected(): void
    {
        foreach (['', '12345', '08123456', 'abcdefghij', '081234567890'] as $bad) {
            try {
                PromptPay::payload($bad, 10);
                $this->fail("ควรปฏิเสธ '{$bad}'");
            } catch (InvalidArgumentException) {
                $this->addToAssertionCount(1);
            }
        }
    }
}
