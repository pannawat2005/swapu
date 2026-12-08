<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\CreditService;
use App\Services\InsufficientCredits;
use App\Services\Notifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class UserController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', Rule::in(['active', 'suspended', 'admin'])],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $users = User::query()
            ->withCount(['products', 'rentals'])
            ->when(! empty($filters['q']), function ($q) use ($filters) {
                $term = '%'.str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $filters['q']).'%';
                $q->where(fn ($w) => $w
                    ->whereRaw("name LIKE ? ESCAPE '!'", [$term])
                    ->orWhereRaw("email LIKE ? ESCAPE '!'", [$term]));
            })
            ->when(($filters['status'] ?? null) === 'suspended', fn ($q) => $q->whereNotNull('suspended_at'))
            ->when(($filters['status'] ?? null) === 'active', fn ($q) => $q->whereNull('suspended_at'))
            ->when(($filters['status'] ?? null) === 'admin', fn ($q) => $q->where('role', 'admin'))
            ->latest('id')
            ->paginate($filters['per_page'] ?? 20)
            ->withQueryString();

        return response()->json($users->through(fn (User $u) => $this->present($u)));
    }

    public function suspend(Request $request, User $user, Notifier $notifier): JsonResponse
    {
        if ($user->id === $request->user()->id || $user->isAdmin()) {
            return response()->json(['message' => 'ระงับบัญชีแอดมินไม่ได้'], 422);
        }

        $data = $request->validate([
            'reason' => ['required', 'string', 'max:500'],
        ], [
            'reason.required' => 'กรุณาระบุเหตุผลที่ระงับบัญชี (ผู้ใช้จะเห็นข้อความนี้)',
        ]);
        $reason = trim($data['reason']);
        $alreadySuspended = $user->suspended_at !== null;

        $user->suspended_at ??= now();
        $user->suspended_reason = $reason;
        $user->save();
        $user->tokens()->delete(); // เด้งออกจากระบบทุกเครื่องทันที

        // ผู้ใช้ที่ถูกระงับเข้าระบบไม่ได้ จะเห็นแจ้งเตือนนี้เมื่อถูกยกเลิกระงับ
        if (! $alreadySuspended) {
            $notifier->send($user, 'account_suspended', 'บัญชีของคุณถูกระงับโดยผู้ดูแลระบบ', "เหตุผล: {$reason}");
        }

        return response()->json($this->present($user));
    }

    // แจก/หักเครดิตด้วยมือ (โปรโมชัน ชดเชย แก้ข้อผิดพลาด) ต้องมีโน้ต และหักเกินยอดที่มีไม่ได้
    public function credits(Request $request, User $user, CreditService $credits): JsonResponse
    {
        $data = $request->validate([
            'amount' => ['required', 'integer', 'not_in:0', 'between:-1000,1000'],
            'note' => ['required', 'string', 'max:200'],
        ], [
            'amount.not_in' => 'จำนวนเครดิตต้องไม่เป็น 0',
            'amount.between' => 'ปรับได้ครั้งละไม่เกิน 1,000 เครดิต',
            'note.required' => 'กรุณาระบุเหตุผล (บันทึกในประวัติของผู้ใช้)',
        ]);

        if ($user->isAdmin()) {
            return response()->json(['message' => 'แอดมินลงประกาศฟรี ไม่ใช้เครดิต'], 422);
        }

        $meta = ['created_by' => $request->user()->id, 'note' => trim($data['note'])];

        if ($data['amount'] > 0) {
            $credits->grant($user, $data['amount'], 'admin', $meta);
        } else {
            try {
                $credits->spend($user, -$data['amount'], 'admin', $meta);
            } catch (InsufficientCredits $e) {
                return response()->json(['message' => "หักไม่ได้ ผู้ใช้มีเครดิตเพียง {$e->balance}"], 422);
            }
        }

        return response()->json($this->present($user->fresh()));
    }

    public function unsuspend(User $user): JsonResponse
    {
        $user->suspended_at = null;
        $user->suspended_reason = null;
        $user->save();

        return response()->json($this->present($user));
    }

    private function present(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role->value,
            'credits' => $user->credits,
            'suspended_at' => $user->suspended_at,
            'suspended_reason' => $user->suspended_reason,
            'created_at' => $user->created_at,
            'products_count' => $user->products_count ?? $user->products()->count(),
            'rentals_count' => $user->rentals_count ?? $user->rentals()->count(),
        ];
    }
}
