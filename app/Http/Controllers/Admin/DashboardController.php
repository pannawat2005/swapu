<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\CreditOrder;
use App\Models\CreditTransaction;
use App\Models\Product;
use App\Models\Rental;
use App\Models\Report;
use App\Models\Review;
use App\Models\User;
use Illuminate\Http\JsonResponse;

class DashboardController extends Controller
{
    public function __invoke(): JsonResponse
    {
        $weekAgo = now()->subDays(7);

        $countBy = fn ($query, string $column) => $query->selectRaw("$column as k, count(*) as n")
            ->groupBy($column)->pluck('n', 'k')->map(fn ($n) => (int) $n);

        return response()->json([
            'users' => [
                'total' => User::count(),
                'new_7d' => User::where('created_at', '>=', $weekAgo)->count(),
                'suspended' => User::whereNotNull('suspended_at')->count(),
                'admins' => User::where('role', 'admin')->count(),
            ],
            'products' => [
                'total' => Product::count(),
                'new_7d' => Product::where('created_at', '>=', $weekAgo)->count(),
                'deleted' => Product::onlyTrashed()->count(),
                'by_type' => $countBy(Product::query(), 'type'),
                'by_status' => $countBy(Product::query(), 'status'),
            ],
            'rentals' => [
                'total' => Rental::count(),
                'new_7d' => Rental::where('created_at', '>=', $weekAgo)->count(),
                'by_status' => $countBy(Rental::query(), 'status'),
            ],
            'reports' => [
                'open' => Report::where('status', 'open')->count(),
                'total' => Report::count(),
            ],
            'reviews' => ['total' => Review::count()],
            // รายได้จริง = ออเดอร์เครดิตที่แอดมินอนุมัติแล้ว (บาท)
            'revenue' => [
                'total' => (int) CreditOrder::where('status', CreditOrder::APPROVED)->sum('amount'),
                'last_30d' => (int) CreditOrder::where('status', CreditOrder::APPROVED)->where('reviewed_at', '>=', now()->subDays(30))->sum('amount'),
                'orders_approved' => CreditOrder::where('status', CreditOrder::APPROVED)->count(),
                'orders_pending' => CreditOrder::where('status', CreditOrder::PENDING)->count(),
                'credits_sold' => (int) CreditOrder::where('status', CreditOrder::APPROVED)->sum('credits'),
                'credits_used' => (int) abs(CreditTransaction::whereIn('type', ['listing', 'upgrade', 'renewal'])->sum('amount')),
            ],
            'categories' => Category::count(),
        ]);
    }
}
