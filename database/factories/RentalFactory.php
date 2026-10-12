<?php

namespace Database\Factories;

use App\Enums\RentalStatus;
use App\Models\Product;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

class RentalFactory extends Factory
{
    public function definition(): array
    {
        return [
            'product_id' => Product::factory()->forRent(),
            'renter_id' => User::factory(),
            'start_date' => now()->addDays(2)->toDateString(),
            'end_date' => now()->addDays(4)->toDateString(),
            'days' => 3,
            'price_per_day' => 100,
            'rent_total' => 300,
            'deposit' => 500,
            'total_amount' => 800,
            'status' => RentalStatus::Pending,
        ];
    }

    public function status(RentalStatus $status): static
    {
        return $this->state(fn () => ['status' => $status]);
    }

    public function between(string $start, string $end): static
    {
        return $this->state(fn () => ['start_date' => $start, 'end_date' => $end]);
    }
}
