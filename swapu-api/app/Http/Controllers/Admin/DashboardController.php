<?php

namespace App\Http\Controllers\Admin;

use App\Enums\ProductStatus;
use App\Enums\RentalStatus;
use App\Http\Controllers\Admin\ProductController as AdminProducts;
use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\CreditOrder;
use App\Models\CreditTransaction;
use App\Models\Product;
use App\Models\Rental;
use App\Models\Report;
use App\Models\Review;
use App\Models\User;
use App\Services\RentalService;
use Carbon\Carbon;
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
                // สถานะประกาศที่ยังไม่ถูกลบ (ถูกลบแยกไว้ใน deleted ไม่นับรวมในสัดส่วน)
                // available = ว่างและยังไม่หมดอายุ (เงื่อนไขเดียวกับ KPI "ประกาศที่เปิดอยู่" และตลาด)
                'by_status' => $this->productStatusCounts(),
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
            'overview' => $this->overview($weekAgo),
        ]);
    }

    /** @return array{available:int, expired:int, pending:int, closed:int} */
    private function productStatusCounts(): array
    {
        $counts = Product::query()->selectRaw('status as k, count(*) as n')->groupBy('status')->pluck('n', 'k');
        $expired = AdminProducts::scopeExpired(Product::query())->count();

        return [
            'available' => (int) ($counts[ProductStatus::Available->value] ?? 0) - $expired,
            'expired' => $expired,
            'pending' => (int) ($counts[ProductStatus::Pending->value] ?? 0),
            'closed' => (int) ($counts[ProductStatus::Closed->value] ?? 0),
        ];
    }

    /**
     * ข้อมูลหน้าภาพรวมใหม่: ตัวเลข KPI, กราฟ 30 วัน, ประกาศล่าสุด
     * วันและเดือนนับตามเวลาไทย (ฐานข้อมูลเก็บตาม timezone ของแอป จึงแปลงไปมาให้ตรงกัน)
     */
    private function overview(Carbon $weekAgo): array
    {
        $tz = RentalService::TIMEZONE;
        $appTz = config('app.timezone');
        $monthStart = Carbon::now($tz)->startOfMonth()->setTimezone($appTz);
        $since = Carbon::now($tz)->subDays(29)->startOfDay()->setTimezone($appTz);

        $perDay = fn ($query) => $query->where('created_at', '>=', $since)->get(['id', 'created_at'])
            ->countBy(fn ($row) => $row->created_at->copy()->setTimezone($tz)->toDateString());
        $users = $perDay(User::query());
        $products = $perDay(Product::query());

        $series = collect(range(29, 0))->map(function (int $ago) use ($tz, $users, $products) {
            $date = Carbon::now($tz)->subDays($ago)->toDateString();

            return ['date' => $date, 'users' => (int) ($users[$date] ?? 0), 'products' => (int) ($products[$date] ?? 0)];
        })->values();

        $approved = fn () => CreditOrder::where('status', CreditOrder::APPROVED);
        $activeRentals = array_map(fn ($s) => $s->value, RentalStatus::active());

        return [
            'kpi' => [
                'users' => ['value' => User::count(), 'new_7d' => User::where('created_at', '>=', $weekAgo)->count()],
                'products' => [
                    'value' => Product::live()->where('status', ProductStatus::Available->value)->count(),
                    'new_7d' => Product::where('created_at', '>=', $weekAgo)->count(),
                ],
                'rentals' => [
                    'value' => Rental::whereIn('status', $activeRentals)->count(),
                    'new_7d' => Rental::where('created_at', '>=', $weekAgo)->count(),
                ],
                'revenue' => [
                    'value' => (int) $approved()->where('reviewed_at', '>=', $monthStart)->sum('amount'),
                    'new_7d' => (int) $approved()->where('reviewed_at', '>=', $weekAgo)->sum('amount'),
                ],
            ],
            'series' => $series,
            'recent_products' => Product::with('owner:id,name')->latest('id')->limit(5)->get()->map(fn (Product $p) => [
                'id' => $p->id,
                'title' => $p->title,
                'type' => $p->type->value,
                'status' => $p->status->value,
                'is_expired' => $p->status === ProductStatus::Available && $p->isExpired(),
                'price' => $p->price,
                'rent_price_per_day' => $p->rent_price_per_day,
                'owner' => $p->owner?->name,
                'created_at' => $p->created_at,
            ])->values(),
        ];
    }
}
