<?php

namespace Tests\Feature;

use App\Models\Conversation;
use App\Models\Message;
use App\Models\Product;
use App\Models\User;
use App\Support\StudentEmail;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

// รหัสนักศึกษาต้องไม่หลุดไปให้ผู้ใช้คนอื่นเห็น (ชื่อเริ่มต้น 'นักศึกษา ปี 68 · K7Q2')
class StudentIdPrivacyTest extends TestCase
{
    use RefreshDatabase;

    private const EMAIL = 's6806021410370@email.kmutnb.ac.th';

    public function test_default_name_uses_only_the_year_and_a_random_code(): void
    {
        $name = StudentEmail::defaultName(self::EMAIL);
        $this->assertMatchesRegularExpression('/^นักศึกษา ปี 68 · [A-Z2-9]{4}$/u', $name);
        $this->assertStringNotContainsString('0370', $name);
        $this->assertSame('สมชาย', StudentEmail::defaultNameFromId('สมชาย'));
        $this->assertSame('tester', StudentEmail::defaultName('tester@gmail.com'));
    }

    public function test_profile_name_cannot_contain_a_full_student_id(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->patchJson('/api/me', ['name' => 's6806021410370'])->assertJsonValidationErrors('name');
        $this->patchJson('/api/me', ['name' => 'ต้น 6806021410370'])->assertJsonValidationErrors('name');
        $this->patchJson('/api/me', ['name' => 'ต้น ปี 68'])->assertOk();
    }

    public function test_other_users_never_receive_the_full_student_id(): void
    {
        $seller = User::factory()->create(['email' => self::EMAIL, 'name' => StudentEmail::defaultName(self::EMAIL)]);
        $buyer = User::factory()->create();
        $product = Product::factory()->for($seller, 'owner')->create();
        $room = Conversation::create(['product_id' => $product->id, 'buyer_id' => $buyer->id]);
        Message::create(['conversation_id' => $room->id, 'sender_id' => $seller->id, 'type' => Message::TEXT, 'body' => 'สวัสดี']);

        Sanctum::actingAs($buyer);
        foreach ([
            "/api/products/{$product->id}",
            '/api/products',
            "/api/users/{$seller->id}",
            '/api/conversations',
            "/api/conversations/{$room->id}",
            "/api/conversations/{$room->id}/messages",
        ] as $url) {
            $body = $this->getJson($url)->assertOk()->getContent();
            $this->assertStringNotContainsString('6806021410370', $body, $url);
            $this->assertStringNotContainsString('0370', $body, $url); // เลขท้ายที่ใช้แยกคนก็ต้องไม่หลุด
        }
    }

    public function test_migrations_rename_raw_and_first_version_names_only(): void
    {
        $raw = User::factory()->create(['name' => 's6806021410370']);
        $firstVersion = User::factory()->create(['name' => 's67xxxxxxx1234']);
        $named = User::factory()->create(['name' => 'สมหญิง']);

        (require database_path('migrations/2026_11_28_130000_mask_student_id_names.php'))->up();
        (require database_path('migrations/2026_11_28_140000_replace_masked_id_names.php'))->up();

        $this->assertMatchesRegularExpression('/^นักศึกษา ปี 68 · [A-Z2-9]{4}$/u', $raw->fresh()->name);
        $this->assertMatchesRegularExpression('/^นักศึกษา ปี 67 · [A-Z2-9]{4}$/u', $firstVersion->fresh()->name);
        $this->assertSame('สมหญิง', $named->fresh()->name);
    }
}
