<?php

namespace Tests\Feature;

use App\Enums\RentalStatus;
use App\Models\Product;
use App\Models\Rental;
use App\Models\Report;
use App\Models\Review;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ReviewsAndReportsTest extends TestCase
{
    use RefreshDatabase;

    private User $owner;
    private User $renter;
    private Product $product;

    protected function setUp(): void
    {
        parent::setUp();

        $this->owner = User::factory()->create(['name' => 'เจ้าของ']);
        $this->renter = User::factory()->create(['name' => 'ผู้เช่า']);
        $this->product = Product::factory()->forRent()->for($this->owner, 'owner')->create();
    }

    private function rental(RentalStatus $status = RentalStatus::Returned, ?User $renter = null): Rental
    {
        return Rental::factory()->status($status)->create([
            'product_id' => $this->product->id,
            'renter_id' => ($renter ?? $this->renter)->id,
        ]);
    }

    // ================= รีวิว =================

    public function test_renter_reviews_owner_after_return(): void
    {
        $rental = $this->rental();
        Sanctum::actingAs($this->renter);

        $this->postJson("/api/rentals/{$rental->id}/review", ['rating' => 5, 'comment' => '  ดีมาก  '])
            ->assertCreated()
            ->assertJsonPath('rating', 5)
            ->assertJsonPath('comment', 'ดีมาก');

        $this->assertDatabaseHas('reviews', [
            'rental_id' => $rental->id,
            'reviewer_id' => $this->renter->id,
            'reviewee_id' => $this->owner->id,
        ]);
    }

    public function test_owner_reviews_renter_and_both_sides_can_review_once_each(): void
    {
        $rental = $this->rental();

        Sanctum::actingAs($this->owner);
        $this->postJson("/api/rentals/{$rental->id}/review", ['rating' => 4])->assertCreated();
        $this->assertDatabaseHas('reviews', ['reviewer_id' => $this->owner->id, 'reviewee_id' => $this->renter->id]);

        Sanctum::actingAs($this->renter);
        $this->postJson("/api/rentals/{$rental->id}/review", ['rating' => 3])->assertCreated();

        $this->assertDatabaseCount('reviews', 2);
    }

    public function test_cannot_review_twice_and_review_cannot_be_edited(): void
    {
        $rental = $this->rental();
        Sanctum::actingAs($this->renter);

        $this->postJson("/api/rentals/{$rental->id}/review", ['rating' => 5])->assertCreated();
        $this->postJson("/api/rentals/{$rental->id}/review", ['rating' => 1])
            ->assertUnprocessable()
            ->assertJsonPath('message', 'คุณรีวิวรายการนี้ไปแล้ว');

        $this->assertSame(5, Review::first()->rating);
        $this->assertDatabaseCount('reviews', 1);
    }

    public function test_cannot_review_before_the_rental_is_returned(): void
    {
        Sanctum::actingAs($this->renter);

        foreach ([RentalStatus::Pending, RentalStatus::Approved, RentalStatus::PickedUp, RentalStatus::Rejected, RentalStatus::Cancelled] as $i => $status) {
            $rental = $this->rental($status, User::factory()->create());
            Sanctum::actingAs($rental->renter);
            $this->postJson("/api/rentals/{$rental->id}/review", ['rating' => 5])
                ->assertUnprocessable()
                ->assertJsonPath('message', 'รีวิวได้หลังคืนของแล้วเท่านั้น');
        }

        $this->assertDatabaseCount('reviews', 0);
    }

    public function test_strangers_cannot_review_a_rental(): void
    {
        $rental = $this->rental();
        Sanctum::actingAs(User::factory()->create());

        $this->postJson("/api/rentals/{$rental->id}/review", ['rating' => 5])->assertForbidden();
        $this->assertDatabaseCount('reviews', 0);
    }

    public function test_review_validation_in_thai(): void
    {
        $rental = $this->rental();
        Sanctum::actingAs($this->renter);
        $url = "/api/rentals/{$rental->id}/review";

        $this->postJson($url, [])->assertJsonPath('errors.rating.0', 'กรุณาเลือกคะแนน');
        $this->postJson($url, ['rating' => 0])->assertJsonPath('errors.rating.0', 'คะแนนต้องอยู่ระหว่าง 1-5 ดาว');
        $this->postJson($url, ['rating' => 6])->assertJsonValidationErrors('rating');
        $this->postJson($url, ['rating' => 'x'])->assertJsonValidationErrors('rating');
        $this->postJson($url, ['rating' => 5, 'comment' => str_repeat('ก', 501)])->assertJsonValidationErrors('comment');
        $this->assertDatabaseCount('reviews', 0);
    }

    public function test_rental_resource_tells_who_can_review(): void
    {
        $rental = $this->rental();

        Sanctum::actingAs($this->renter);
        $this->getJson('/api/my/rentals')->assertJsonPath('data.0.can_review', true)->assertJsonPath('data.0.my_review', null);

        $this->postJson("/api/rentals/{$rental->id}/review", ['rating' => 4, 'comment' => 'โอเค']);
        $this->getJson('/api/my/rentals')
            ->assertJsonPath('data.0.can_review', false)
            ->assertJsonPath('data.0.my_review.rating', 4);

        // ฝั่งเจ้าของยังรีวิวได้ ไม่ปนกับของผู้เช่า
        Sanctum::actingAs($this->owner);
        $this->getJson('/api/my/rental-requests')->assertJsonPath('data.0.can_review', true)->assertJsonPath('data.0.my_review', null);

        // รายการที่ยังไม่จบ รีวิวไม่ได้
        $this->rental(RentalStatus::Approved, User::factory()->create());
        $statuses = collect($this->getJson('/api/my/rental-requests')->json('data'))->pluck('can_review', 'status');
        $this->assertFalse($statuses['approved']);
    }

    // ---------- โปรไฟล์สาธารณะ ----------

    public function test_public_profile_shows_rating_and_available_products_only(): void
    {
        $r1 = $this->rental();
        $r2 = $this->rental(RentalStatus::Returned, User::factory()->create());
        Review::create(['rental_id' => $r1->id, 'reviewer_id' => $this->renter->id, 'reviewee_id' => $this->owner->id, 'rating' => 5]);
        Review::create(['rental_id' => $r2->id, 'reviewer_id' => $r2->renter_id, 'reviewee_id' => $this->owner->id, 'rating' => 4]);
        Product::factory()->status(\App\Enums\ProductStatus::Closed)->for($this->owner, 'owner')->create();
        Sanctum::actingAs($this->renter);

        $res = $this->getJson("/api/users/{$this->owner->id}")->assertOk()
            ->assertJsonPath('name', 'เจ้าของ')
            ->assertJsonPath('rating_avg', 4.5)
            ->assertJsonPath('rating_count', 2)
            ->assertJsonPath('products_count', 1)
            ->assertJsonCount(1, 'products');

        $json = $res->getContent();
        $this->assertStringNotContainsString($this->owner->email, $json); // ไม่เปิดอีเมล
        $this->assertArrayNotHasKey('contact', $res->json());
    }

    public function test_profile_without_reviews_has_null_rating(): void
    {
        Sanctum::actingAs($this->renter);

        $this->getJson("/api/users/{$this->owner->id}")->assertJsonPath('rating_avg', null)->assertJsonPath('rating_count', 0);
    }

    public function test_reviews_list_is_paginated_with_context(): void
    {
        for ($i = 0; $i < 12; $i++) {
            $rental = $this->rental(RentalStatus::Returned, User::factory()->create());
            Review::create(['rental_id' => $rental->id, 'reviewer_id' => $rental->renter_id, 'reviewee_id' => $this->owner->id, 'rating' => 5, 'comment' => "รีวิว $i"]);
        }
        Sanctum::actingAs($this->renter);

        $page1 = $this->getJson("/api/users/{$this->owner->id}/reviews")->assertOk()
            ->assertJsonCount(10, 'data')
            ->assertJsonPath('total', 12)
            ->assertJsonPath('last_page', 2)
            ->assertJsonPath('data.0.reviewer_role', 'renter')
            ->assertJsonPath('data.0.product.id', $this->product->id);
        $this->assertArrayNotHasKey('email', $page1->json('data.0.reviewer'));
        $this->getJson("/api/users/{$this->owner->id}/reviews?page=2")->assertJsonCount(2, 'data');
    }

    public function test_suspended_profile_is_hidden_from_students_but_not_admins(): void
    {
        $suspended = User::factory()->suspended()->create();

        Sanctum::actingAs($this->renter);
        $this->getJson("/api/users/{$suspended->id}")->assertNotFound();
        $this->getJson("/api/users/{$suspended->id}/reviews")->assertNotFound();

        Sanctum::actingAs(User::factory()->admin()->create());
        $this->getJson("/api/users/{$suspended->id}")->assertOk()->assertJsonPath('suspended', true);
    }

    public function test_product_detail_shows_owner_rating(): void
    {
        $rental = $this->rental();
        Review::create(['rental_id' => $rental->id, 'reviewer_id' => $this->renter->id, 'reviewee_id' => $this->owner->id, 'rating' => 4]);
        Sanctum::actingAs($this->renter);

        $this->getJson("/api/products/{$this->product->id}")
            ->assertJsonPath('data.owner.rating_avg', 4)
            ->assertJsonPath('data.owner.rating_count', 1);
    }

    public function test_only_admin_can_delete_a_review(): void
    {
        $rental = $this->rental();
        $review = Review::create(['rental_id' => $rental->id, 'reviewer_id' => $this->renter->id, 'reviewee_id' => $this->owner->id, 'rating' => 1, 'comment' => 'หยาบคาย']);

        Sanctum::actingAs($this->renter); // แม้เป็นเจ้าของรีวิวเองก็ลบไม่ได้
        $this->deleteJson("/api/admin/reviews/{$review->id}")->assertForbidden();

        Sanctum::actingAs(User::factory()->admin()->create());
        $this->deleteJson("/api/admin/reviews/{$review->id}")->assertOk();
        $this->assertDatabaseCount('reviews', 0);
    }

    // ================= รายงาน =================

    public function test_user_reports_a_product(): void
    {
        Sanctum::actingAs($this->renter);

        $this->postJson('/api/reports', [
            'target_type' => 'product', 'target_id' => $this->product->id, 'reason' => 'fraud', 'details' => '  หลอกให้โอนเงิน ',
        ])->assertCreated();

        $this->assertDatabaseHas('reports', [
            'reporter_id' => $this->renter->id, 'target_type' => 'product', 'target_id' => $this->product->id,
            'reason' => 'fraud', 'status' => 'open', 'details' => 'หลอกให้โอนเงิน',
        ]);
    }

    public function test_user_reports_an_account(): void
    {
        Sanctum::actingAs($this->renter);

        $this->postJson('/api/reports', ['target_type' => 'user', 'target_id' => $this->owner->id, 'reason' => 'spam'])
            ->assertCreated();
    }

    public function test_report_validation_rules(): void
    {
        Sanctum::actingAs($this->renter);
        $base = ['target_type' => 'product', 'target_id' => $this->product->id, 'reason' => 'spam'];

        $this->postJson('/api/reports', [])->assertJsonPath('errors.reason.0', 'กรุณาเลือกเหตุผล');
        $this->postJson('/api/reports', array_merge($base, ['reason' => 'nonsense']))->assertJsonValidationErrors('reason');
        $this->postJson('/api/reports', array_merge($base, ['target_type' => 'review']))->assertJsonValidationErrors('target_type');
        $this->postJson('/api/reports', array_merge($base, ['reason' => 'other']))
            ->assertJsonPath('errors.details.0', 'กรุณาอธิบายรายละเอียด'); // เหตุผลอื่นๆ ต้องมีรายละเอียด
        $this->postJson('/api/reports', array_merge($base, ['details' => str_repeat('ก', 501)]))->assertJsonValidationErrors('details');
        $this->postJson('/api/reports', array_merge($base, ['target_id' => 99999]))
            ->assertJsonPath('errors.target_id.0', 'ไม่พบประกาศนี้');
        $this->postJson('/api/reports', ['target_type' => 'user', 'target_id' => 99999, 'reason' => 'spam'])
            ->assertJsonPath('errors.target_id.0', 'ไม่พบบัญชีนี้');
        $this->assertDatabaseCount('reports', 0);
    }

    public function test_cannot_report_yourself_or_your_own_product(): void
    {
        Sanctum::actingAs($this->owner);

        $this->postJson('/api/reports', ['target_type' => 'product', 'target_id' => $this->product->id, 'reason' => 'spam'])
            ->assertJsonPath('errors.target_id.0', 'รายงานของตัวเองไม่ได้');
        $this->postJson('/api/reports', ['target_type' => 'user', 'target_id' => $this->owner->id, 'reason' => 'spam'])
            ->assertUnprocessable();
        $this->assertDatabaseCount('reports', 0);
    }

    public function test_duplicate_open_report_blocked_but_allowed_again_after_it_is_closed(): void
    {
        Sanctum::actingAs($this->renter);
        $payload = ['target_type' => 'product', 'target_id' => $this->product->id, 'reason' => 'spam'];

        $this->postJson('/api/reports', $payload)->assertCreated();
        $this->postJson('/api/reports', $payload)
            ->assertUnprocessable()
            ->assertJsonPath('errors.target_id.0', 'คุณรายงานเรื่องนี้ไว้แล้ว รอผู้ดูแลตรวจสอบ');

        Report::query()->update(['status' => 'dismissed']);
        $this->postJson('/api/reports', $payload)->assertCreated();

        // คนละคนรายงานเรื่องเดียวกันได้
        Sanctum::actingAs(User::factory()->create());
        $this->postJson('/api/reports', $payload)->assertCreated();
    }

    public function test_cannot_report_a_deleted_product(): void
    {
        $this->product->delete();
        Sanctum::actingAs($this->renter);

        $this->postJson('/api/reports', ['target_type' => 'product', 'target_id' => $this->product->id, 'reason' => 'spam'])
            ->assertUnprocessable();
    }

    public function test_report_routes_require_login(): void
    {
        $this->postJson('/api/reports', [])->assertUnauthorized();
        $this->getJson("/api/users/{$this->owner->id}")->assertUnauthorized();
        $this->postJson('/api/rentals/1/review', [])->assertUnauthorized();
    }

    // ---------- แอดมินจัดการรายงาน ----------

    private function makeReports(): array
    {
        $a = Report::create(['reporter_id' => $this->renter->id, 'target_type' => 'product', 'target_id' => $this->product->id, 'reason' => 'fraud', 'details' => 'หลอก']);
        $b = Report::create(['reporter_id' => $this->renter->id, 'target_type' => 'user', 'target_id' => $this->owner->id, 'reason' => 'spam']);

        return [$a, $b];
    }

    public function test_regular_students_cannot_use_admin_report_routes(): void
    {
        [$a] = $this->makeReports();
        Sanctum::actingAs($this->renter);

        $this->getJson('/api/admin/reports')->assertForbidden();
        $this->postJson("/api/admin/reports/{$a->id}/resolve")->assertForbidden();
        $this->postJson("/api/admin/reports/{$a->id}/dismiss")->assertForbidden();
        $this->assertSame('open', $a->fresh()->status->value);
    }

    public function test_admin_lists_reports_with_targets_reporter_and_filters(): void
    {
        [$a, $b] = $this->makeReports();
        $b->update(['status' => 'dismissed']);
        Sanctum::actingAs(User::factory()->admin()->create());

        $open = $this->getJson('/api/admin/reports')->assertOk()->assertJsonCount(1, 'data');
        $open->assertJsonPath('data.0.target.type', 'product')
            ->assertJsonPath('data.0.target.label', $this->product->title)
            ->assertJsonPath('data.0.target.owner.email', $this->owner->email)
            ->assertJsonPath('data.0.reporter.email', $this->renter->email)
            ->assertJsonPath('data.0.reason_label', 'ฉ้อโกง / หลอกลวง');

        $this->getJson('/api/admin/reports?status=dismissed')->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.target.type', 'user');
        $this->getJson('/api/admin/reports?status=all')->assertJsonCount(2, 'data');
        $this->getJson('/api/admin/reports?status=hack')->assertUnprocessable();
    }

    public function test_admin_resolves_and_dismisses_with_note_and_cannot_reclose(): void
    {
        [$a, $b] = $this->makeReports();
        $admin = User::factory()->admin()->create(['name' => 'แอดมิน']);
        Sanctum::actingAs($admin);

        $this->postJson("/api/admin/reports/{$a->id}/resolve", ['note' => ' ลบประกาศแล้ว '])
            ->assertOk()
            ->assertJsonPath('status', 'resolved')
            ->assertJsonPath('admin_note', 'ลบประกาศแล้ว')
            ->assertJsonPath('handled_by', 'แอดมิน');
        $this->assertSame($admin->id, $a->fresh()->handled_by);
        $this->assertNotNull($a->fresh()->handled_at);

        $this->postJson("/api/admin/reports/{$b->id}/dismiss")->assertOk()->assertJsonPath('status', 'dismissed');

        $this->postJson("/api/admin/reports/{$a->id}/dismiss")
            ->assertUnprocessable()
            ->assertJsonPath('message', 'เรื่องนี้ถูกปิดไปแล้ว');
        $this->assertSame('resolved', $a->fresh()->status->value);
    }

    public function test_report_target_survives_deletion_and_suspension(): void
    {
        [$a, $b] = $this->makeReports();
        $this->product->delete();
        $this->owner->forceFill(['suspended_at' => now()])->save();
        Sanctum::actingAs(User::factory()->admin()->create());

        $rows = collect($this->getJson('/api/admin/reports')->json('data'))->keyBy('id');
        $this->assertTrue($rows[$a->id]['target']['deleted']);
        $this->assertTrue($rows[$b->id]['target']['suspended']);
    }

    public function test_summary_and_stats_expose_open_reports_to_admins_only(): void
    {
        [$a] = $this->makeReports();
        $a->update(['status' => 'resolved']);

        Sanctum::actingAs($this->renter);
        $this->assertArrayNotHasKey('open_reports', $this->getJson('/api/my/summary')->json());

        Sanctum::actingAs(User::factory()->admin()->create());
        $this->getJson('/api/my/summary')->assertJsonPath('open_reports', 1);
        $this->getJson('/api/admin/stats')->assertJsonPath('reports.open', 1)->assertJsonPath('reports.total', 2);
    }
}
