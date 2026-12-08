<?php

namespace Tests\Feature;

use App\Models\Announcement;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AnnouncementsTest extends TestCase
{
    use RefreshDatabase;

    private ?Announcement $seeded;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
        $this->seeded = Announcement::first();   // ประกาศต้อนรับที่ migration สร้างไว้
        Announcement::query()->delete();          // ล้างให้แต่ละเทสต์คุมข้อมูลเอง
    }

    private function make(array $attrs = []): Announcement
    {
        return Announcement::create($attrs + ['title' => 'โปรโมชัน', 'audience' => 'all', 'is_active' => true, 'priority' => 0]);
    }

    private function png(string $name = 'poster.png'): UploadedFile
    {
        $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==');

        return UploadedFile::fake()->createWithContent($name, $png);
    }

    // ================= ฝั่งผู้ใช้ =================

    public function test_the_default_welcome_announcement_is_seeded_by_the_migration(): void
    {
        $a = $this->seeded;
        $this->assertNotNull($a);
        $this->assertTrue($a->is_active);
        $this->assertSame('new_users', $a->audience);
        $this->assertStringContainsString('30 เครดิต', $a->title);
        $this->assertSame('/products/new', $a->cta_url);
    }

    public function test_the_active_announcement_is_returned_with_its_fields(): void
    {
        $this->make(['title' => 'ลดแรง', 'body' => 'รายละเอียด', 'cta_label' => 'ไปเลย', 'cta_url' => '/products/new', 'image_path' => 'announcements/p.png']);
        Sanctum::actingAs(User::factory()->create());

        $this->getJson('/api/announcements/active')->assertOk()
            ->assertJsonPath('data.title', 'ลดแรง')
            ->assertJsonPath('data.cta_url', '/products/new')
            ->assertJsonPath('data.image_url', Storage::disk('public')->url('announcements/p.png'));
    }

    public function test_nothing_to_show_returns_null(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->getJson('/api/announcements/active')->assertOk()->assertJsonPath('data', null);
    }

    public function test_inactive_and_out_of_window_announcements_are_skipped(): void
    {
        $this->make(['title' => 'ปิดอยู่', 'is_active' => false]);
        $this->make(['title' => 'ยังไม่เริ่ม', 'starts_at' => now()->addDay()]);
        $this->make(['title' => 'หมดเวลาแล้ว', 'ends_at' => now()->subMinute()]);
        $this->make(['title' => 'อยู่ในช่วง', 'starts_at' => now()->subDay(), 'ends_at' => now()->addDay()]);
        Sanctum::actingAs(User::factory()->create());

        $this->getJson('/api/announcements/active')->assertJsonPath('data.title', 'อยู่ในช่วง');
    }

    public function test_new_user_audience_depends_on_the_account_age(): void
    {
        $this->make(['title' => 'สำหรับบัญชีใหม่', 'audience' => 'new_users', 'new_user_days' => 3]);

        Sanctum::actingAs(User::factory()->create(['created_at' => now()->subDays(2)]));
        $this->getJson('/api/announcements/active')->assertJsonPath('data.title', 'สำหรับบัญชีใหม่');

        Sanctum::actingAs(User::factory()->create(['created_at' => now()->subDays(4)]));
        $this->getJson('/api/announcements/active')->assertJsonPath('data', null);
    }

    public function test_the_highest_priority_wins_and_the_next_shows_after_dismissal(): void
    {
        $low = $this->make(['title' => 'ต่ำ', 'priority' => 1]);
        $high = $this->make(['title' => 'สูง', 'priority' => 9]);
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->getJson('/api/announcements/active')->assertJsonPath('data.title', 'สูง');

        $this->postJson("/api/announcements/{$high->id}/dismiss")->assertOk();
        $this->getJson('/api/announcements/active')->assertJsonPath('data.title', 'ต่ำ');

        $this->postJson("/api/announcements/{$low->id}/dismiss")->assertOk();
        $this->getJson('/api/announcements/active')->assertJsonPath('data', null);
    }

    public function test_dismissal_is_per_user_and_idempotent(): void
    {
        $a = $this->make();
        $first = User::factory()->create();
        $second = User::factory()->create();

        Sanctum::actingAs($first);
        $this->postJson("/api/announcements/{$a->id}/dismiss")->assertOk();
        $this->postJson("/api/announcements/{$a->id}/dismiss")->assertOk();      // กดซ้ำไม่ error
        $this->assertSame(1, DB::table('announcement_dismissals')->count());

        Sanctum::actingAs($second);
        $this->getJson('/api/announcements/active')->assertJsonPath('data.title', 'โปรโมชัน'); // คนอื่นยังเห็น
    }

    public function test_dismissing_a_missing_announcement_is_404_and_login_is_required(): void
    {
        Sanctum::actingAs(User::factory()->create());
        $this->postJson('/api/announcements/9999/dismiss')->assertNotFound();

        $this->app['auth']->forgetGuards();
        $this->getJson('/api/announcements/active')->assertUnauthorized();
    }

    // ================= ฝั่งแอดมิน =================

    public function test_students_cannot_manage_announcements(): void
    {
        $a = $this->make();
        Sanctum::actingAs(User::factory()->create());

        $this->getJson('/api/admin/announcements')->assertForbidden();
        $this->postJson('/api/admin/announcements', ['title' => 'x', 'audience' => 'all'])->assertForbidden();
        $this->postJson("/api/admin/announcements/{$a->id}", ['title' => 'x', 'audience' => 'all'])->assertForbidden();
        $this->deleteJson("/api/admin/announcements/{$a->id}")->assertForbidden();
        $this->assertDatabaseCount('announcements', 1);
    }

    public function test_admin_creates_an_announcement_with_a_poster_image(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());

        $res = $this->post('/api/admin/announcements', [
            'title' => 'ฟรีเครดิต', 'body' => 'สมัครวันนี้', 'audience' => 'new_users', 'new_user_days' => 3,
            'cta_url' => '/products/new', 'cta_label' => 'ลงเลย', 'priority' => 5, 'is_active' => 1, 'image' => $this->png(),
        ], ['Accept' => 'application/json'])->assertCreated()
            ->assertJsonPath('audience', 'new_users')->assertJsonPath('new_user_days', 3)->assertJsonPath('priority', 5);

        Storage::disk('public')->assertExists(Announcement::first()->image_path);
        $this->assertNotNull($res->json('image_url'));
    }

    public function test_switching_the_audience_to_all_clears_the_days_and_a_link_gets_a_default_label(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());

        $this->postJson('/api/admin/announcements', ['title' => 'x', 'audience' => 'all', 'new_user_days' => 9, 'cta_url' => '/market'])
            ->assertCreated()->assertJsonPath('new_user_days', null)->assertJsonPath('cta_label', 'ดูเลย');
    }

    public function test_announcement_validation_in_thai(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());

        $this->postJson('/api/admin/announcements', [])->assertJsonPath('errors.title.0', 'กรุณาระบุหัวข้อ');
        $this->postJson('/api/admin/announcements', ['title' => 'x', 'audience' => 'new_users'])
            ->assertJsonPath('errors.new_user_days.0', 'กรุณาระบุว่าบัญชีใหม่อายุไม่เกินกี่วัน');
        $this->postJson('/api/admin/announcements', ['title' => 'x', 'audience' => 'all', 'starts_at' => '2026-12-01', 'ends_at' => '2026-11-01'])
            ->assertJsonPath('errors.ends_at.0', 'วันสิ้นสุดต้องหลังวันเริ่ม');
        $this->postJson('/api/admin/announcements', ['title' => 'x', 'audience' => 'everyone'])->assertJsonValidationErrors('audience');
    }

    public function test_only_in_site_links_are_allowed_in_the_button(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());

        foreach (['https://evil.example', '//evil.example', 'javascript:alert(1)', '/\\evil', 'products/new'] as $bad) {
            $this->postJson('/api/admin/announcements', ['title' => 'x', 'audience' => 'all', 'cta_url' => $bad])
                ->assertJsonValidationErrors('cta_url');
        }
        foreach (['/products/new', '/', '/products?type=rent'] as $good) {
            $this->postJson('/api/admin/announcements', ['title' => 'x', 'audience' => 'all', 'cta_url' => $good])->assertCreated();
        }
    }

    public function test_image_rules(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());

        $this->post('/api/admin/announcements', ['title' => 'x', 'audience' => 'all', 'image' => UploadedFile::fake()->create('a.php', 5, 'application/x-php')], ['Accept' => 'application/json'])
            ->assertJsonValidationErrors('image');
        $this->assertDatabaseCount('announcements', 0);
    }

    public function test_updating_can_replace_or_remove_the_image(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $id = $this->post('/api/admin/announcements', ['title' => 'x', 'audience' => 'all', 'image' => $this->png()], ['Accept' => 'application/json'])->json('id');
        $old = Announcement::find($id)->image_path;

        $this->post("/api/admin/announcements/{$id}", ['title' => 'แก้แล้ว', 'audience' => 'all', 'image' => $this->png('new.png')], ['Accept' => 'application/json'])
            ->assertOk()->assertJsonPath('title', 'แก้แล้ว');
        Storage::disk('public')->assertMissing($old);
        $new = Announcement::find($id)->image_path;
        Storage::disk('public')->assertExists($new);

        $this->postJson("/api/admin/announcements/{$id}", ['title' => 'แก้แล้ว', 'audience' => 'all', 'remove_image' => true])
            ->assertOk()->assertJsonPath('image_url', null);
        Storage::disk('public')->assertMissing($new);
    }

    public function test_toggling_off_hides_it_from_users(): void
    {
        $a = $this->make();
        Sanctum::actingAs(User::factory()->admin()->create());

        $this->postJson("/api/admin/announcements/{$a->id}", ['title' => 'โปรโมชัน', 'audience' => 'all', 'is_active' => false])->assertOk();

        Sanctum::actingAs(User::factory()->create());
        $this->getJson('/api/announcements/active')->assertJsonPath('data', null);
    }

    public function test_admin_list_shows_how_many_dismissed_and_delete_removes_the_file(): void
    {
        $admin = User::factory()->admin()->create();
        Sanctum::actingAs($admin);
        $id = $this->post('/api/admin/announcements', ['title' => 'x', 'audience' => 'all', 'image' => $this->png()], ['Accept' => 'application/json'])->json('id');
        $path = Announcement::find($id)->image_path;

        foreach (User::factory()->count(2)->create() as $u) {
            Sanctum::actingAs($u);
            $this->postJson("/api/announcements/{$id}/dismiss");
        }

        Sanctum::actingAs($admin);
        $this->getJson('/api/admin/announcements')->assertJsonPath('0.dismissed_count', 2);

        $this->deleteJson("/api/admin/announcements/{$id}")->assertOk();
        Storage::disk('public')->assertMissing($path);
        $this->assertDatabaseCount('announcement_dismissals', 0);          // ลบแล้ว บันทึกการปิดก็หายตาม
    }
}
