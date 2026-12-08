<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Announcement;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class AnnouncementController extends Controller
{
    public function index(): JsonResponse
    {
        $dismissed = DB::table('announcement_dismissals')
            ->select('announcement_id', DB::raw('count(*) as n'))->groupBy('announcement_id')->pluck('n', 'announcement_id');

        return response()->json(
            Announcement::orderByDesc('priority')->orderByDesc('id')->get()->map(fn (Announcement $a) => $this->present($a, (int) ($dismissed[$a->id] ?? 0)))
        );
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request);
        $image = $request->file('image');
        unset($data['image'], $data['remove_image']);

        $announcement = Announcement::create($data + ['image_path' => $image?->store('announcements', 'public')]);

        return response()->json($this->present($announcement, 0), 201);
    }

    // แก้ไข: ใช้ POST เพราะต้องส่งรูปแบบ multipart (PHP อ่านไฟล์ที่มากับ PUT ไม่ได้)
    public function update(Request $request, Announcement $announcement): JsonResponse
    {
        $data = $this->validated($request);
        $image = $request->file('image');
        $remove = (bool) ($data['remove_image'] ?? false);
        unset($data['image'], $data['remove_image']);

        if ($image || $remove) {
            if ($announcement->image_path) {
                Storage::disk('public')->delete($announcement->image_path);
            }
            $data['image_path'] = $image?->store('announcements', 'public');
        }

        $announcement->update($data);

        return response()->json($this->present($announcement->fresh()));
    }

    public function destroy(Announcement $announcement): JsonResponse
    {
        if ($announcement->image_path) {
            Storage::disk('public')->delete($announcement->image_path);
        }
        $announcement->delete();

        return response()->json(['message' => 'ลบประกาศแล้ว']);
    }

    private function validated(Request $request): array
    {
        $data = $request->validate([
            'title' => ['required', 'string', 'max:120'],
            'body' => ['nullable', 'string', 'max:1000'],
            'cta_label' => ['nullable', 'string', 'max:40'],
            // ลิงก์ในเว็บเท่านั้น (ขึ้นต้นด้วย / ไม่ใช่ // หรือ http) กันใช้ป๊อปอัปพาผู้ใช้ไปเว็บอื่น
            'cta_url' => ['nullable', 'string', 'max:200', 'regex:/^\/(?![\/\\\\])\S*$/'],
            'audience' => ['required', 'in:all,new_users'],
            'new_user_days' => ['required_if:audience,new_users', 'nullable', 'integer', 'min:1', 'max:365'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after:starts_at'],
            'is_active' => ['sometimes', 'boolean'],
            'priority' => ['sometimes', 'integer', 'min:-100', 'max:100'],
            'image' => ['nullable', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:3072'],
            'remove_image' => ['sometimes', 'boolean'],
        ], [
            'title.required' => 'กรุณาระบุหัวข้อ',
            'cta_url.regex' => 'ลิงก์ต้องเป็นหน้าในเว็บนี้ เช่น /products/new (ขึ้นต้นด้วย / เท่านั้น)',
            'new_user_days.required_if' => 'กรุณาระบุว่าบัญชีใหม่อายุไม่เกินกี่วัน',
            'ends_at.after' => 'วันสิ้นสุดต้องหลังวันเริ่ม',
            'image.image' => 'ไฟล์ต้องเป็นรูปภาพ',
            'image.mimes' => 'รองรับเฉพาะไฟล์ JPG, PNG, WebP',
            'image.max' => 'รูปต้องไม่เกิน 3 MB',
        ]);

        if (($data['audience'] ?? 'all') === 'all') {
            $data['new_user_days'] = null;
        }
        $data['cta_label'] = ($data['cta_url'] ?? null) ? ($data['cta_label'] ?? 'ดูเลย') : null;

        return $data;
    }

    private function present(Announcement $a, ?int $dismissed = null): array
    {
        return [
            'id' => $a->id,
            'title' => $a->title,
            'body' => $a->body,
            'image_url' => $a->imageUrl(),
            'cta_label' => $a->cta_label,
            'cta_url' => $a->cta_url,
            'audience' => $a->audience,
            'new_user_days' => $a->new_user_days,
            'starts_at' => $a->starts_at,
            'ends_at' => $a->ends_at,
            'is_active' => $a->is_active,
            'priority' => $a->priority,
            'dismissed_count' => $dismissed ?? DB::table('announcement_dismissals')->where('announcement_id', $a->id)->count(),
        ];
    }
}
