<?php

namespace Tests\Unit;

use App\Support\ThaiText;
use PHPUnit\Framework\TestCase;

class ThaiTextTest extends TestCase
{
    public function test_inserts_zero_width_space_only_between_thai_words(): void
    {
        $html = (string) ThaiText::wrap('อย่าส่งรหัสให้ใคร แม้แต่ทีมงาน SwapU');

        $this->assertSame('อย่า&#8203;ส่ง&#8203;รหัส&#8203;ให้&#8203;ใคร แม้แต่&#8203;ทีม&#8203;งาน SwapU', $html);
    }

    public function test_keeps_punctuation_attached_and_converts_nbsp(): void
    {
        $html = (string) ThaiText::wrap("เวลา\u{00A0}20:38\u{00A0}น.");

        $this->assertSame('เวลา&nbsp;20:38&nbsp;น.', $html);
    }

    public function test_escapes_html(): void
    {
        $this->assertSame('&lt;b&gt;ทดสอบ&lt;/b&gt;', (string) ThaiText::wrap('<b>ทดสอบ</b>'));
    }

    public function test_unlinked_email_breaks_auto_linking(): void
    {
        $this->assertSame('a.b&#8203;@email&#8203;.kmutnb&#8203;.ac&#8203;.th', (string) ThaiText::unlinkedEmail('a.b@email.kmutnb.ac.th'));
    }
}
