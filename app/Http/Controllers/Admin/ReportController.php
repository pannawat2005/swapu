<?php

namespace App\Http\Controllers\Admin;

use App\Enums\ReportStatus;
use App\Http\Controllers\Controller;
use App\Models\Conversation;
use App\Models\Product;
use App\Models\Report;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ReportController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'status' => ['nullable', Rule::in(['open', 'resolved', 'dismissed', 'all'])],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);
        $status = $filters['status'] ?? 'open';

        $reports = Report::query()
            ->with(['reporter:id,name,email', 'handler:id,name'])
            ->when($status !== 'all', fn ($q) => $q->where('status', $status))
            ->orderByRaw("case when status = 'open' then 0 else 1 end") // ที่รอตรวจสอบขึ้นก่อน
            ->latest('id')
            ->paginate($filters['per_page'] ?? 20)
            ->withQueryString();

        return response()->json($reports->through(fn (Report $r) => $this->present($r)));
    }

    // ดำเนินการแล้ว (เช่น ลบประกาศ / ระงับบัญชีไปแล้ว)
    public function resolve(Request $request, Report $report): JsonResponse
    {
        return $this->close($request, $report, ReportStatus::Resolved);
    }

    // ตรวจแล้วไม่พบความผิด
    public function dismiss(Request $request, Report $report): JsonResponse
    {
        return $this->close($request, $report, ReportStatus::Dismissed);
    }

    private function close(Request $request, Report $report, ReportStatus $status): JsonResponse
    {
        $data = $request->validate(['note' => ['nullable', 'string', 'max:500']], [
            'note.max' => 'โน้ตต้องไม่เกิน :max ตัวอักษร',
        ]);

        if ($report->status !== ReportStatus::Open) {
            return response()->json(['message' => 'เรื่องนี้ถูกปิดไปแล้ว'], 422);
        }

        $report->update([
            'status' => $status,
            'handled_by' => $request->user()->id,
            'handled_at' => now(),
            'admin_note' => isset($data['note']) ? (trim($data['note']) ?: null) : null,
        ]);

        return response()->json($this->present($report->load(['reporter:id,name,email', 'handler:id,name'])));
    }

    private function present(Report $r): array
    {
        if ($r->target_type === 'product') {
            $product = Product::withTrashed()->with('owner:id,name,email')->find($r->target_id);
            $target = [
                'type' => 'product',
                'id' => $r->target_id,
                'label' => $product?->title ?? '(ไม่พบประกาศ)',
                'deleted' => $product?->trashed() ?? true,
                'owner' => $product ? [
                    'id' => $product->owner->id,
                    'name' => $product->owner->name,
                    'email' => $product->owner->email,
                ] : null,
            ];
        } elseif ($r->target_type === 'conversation') {
            $conversation = Conversation::with(['product', 'buyer:id,name,email'])->find($r->target_id);
            $seller = $conversation ? User::find($conversation->product->user_id) : null;
            $target = [
                'type' => 'conversation',
                'id' => $r->target_id,
                'label' => $conversation ? 'แชทเรื่อง "' . $conversation->product->title . '"' : '(ไม่พบห้องแชท)',
                'missing' => $conversation === null,
                // ผู้ร่วมสนทนาทั้งสองฝ่าย (ให้แอดมินเลือกดำเนินการกับฝ่ายที่ทำผิด)
                'participants' => $conversation ? collect([
                    ['role' => 'buyer', 'user' => $conversation->buyer],
                    ['role' => 'seller', 'user' => $seller],
                ])->filter(fn ($p) => $p['user'])->map(fn ($p) => [
                    'role' => $p['role'],
                    'id' => $p['user']->id,
                    'name' => $p['user']->name,
                    'email' => $p['user']->email,
                    'suspended' => $p['user']->isSuspended(),
                    'is_admin' => $p['user']->isAdmin(),
                ])->values()->all() : [],
            ];
        } else {
            $user = User::find($r->target_id);
            $target = [
                'type' => 'user',
                'id' => $r->target_id,
                'label' => $user?->name ?? '(ไม่พบบัญชี)',
                'email' => $user?->email,
                'suspended' => $user?->isSuspended() ?? false,
                'is_admin' => $user?->isAdmin() ?? false,
                'missing' => $user === null,
            ];
        }

        return [
            'id' => $r->id,
            'status' => $r->status->value,
            'reason' => $r->reason->value,
            'reason_label' => $r->reason->label(),
            'details' => $r->details,
            'created_at' => $r->created_at,
            'handled_at' => $r->handled_at,
            'admin_note' => $r->admin_note,
            'handled_by' => $r->handler?->name,
            'reporter' => ['id' => $r->reporter->id, 'name' => $r->reporter->name, 'email' => $r->reporter->email],
            'target' => $target,
        ];
    }
}
