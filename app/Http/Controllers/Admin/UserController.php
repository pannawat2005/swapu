<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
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
                $term = '%' . str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $filters['q']) . '%';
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

    public function suspend(Request $request, User $user): JsonResponse
    {
        if ($user->id === $request->user()->id || $user->isAdmin()) {
            return response()->json(['message' => 'ระงับบัญชีแอดมินไม่ได้'], 422);
        }

        $user->suspended_at ??= now();
        $user->save();
        $user->tokens()->delete(); // เด้งออกจากระบบทุกเครื่องทันที

        return response()->json($this->present($user));
    }

    public function unsuspend(User $user): JsonResponse
    {
        $user->suspended_at = null;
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
            'suspended_at' => $user->suspended_at,
            'created_at' => $user->created_at,
            'products_count' => $user->products_count ?? $user->products()->count(),
            'rentals_count' => $user->rentals_count ?? $user->rentals()->count(),
        ];
    }
}
