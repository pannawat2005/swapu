<?php

namespace Database\Factories;

use App\Enums\ProductStatus;
use App\Enums\ProductType;
use App\Models\Category;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

class ProductFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'category_id' => Category::factory(),
            'title' => fake()->sentence(3),
            'description' => fake()->paragraph(),
            'type' => ProductType::Sale,
            'price' => fake()->numberBetween(20, 5000),
            'rent_price_per_day' => null,
            'deposit' => 0,
            'status' => ProductStatus::Available,
            'expires_at' => now()->addDays(30),
        ];
    }

    public function expired(): static
    {
        return $this->state(fn () => ['expires_at' => now()->subDay()]);
    }

    public function forRent(): static
    {
        return $this->state(fn () => [
            'type' => ProductType::Rent,
            'price' => null,
            'rent_price_per_day' => fake()->numberBetween(10, 300),
            'deposit' => fake()->numberBetween(50, 1000),
        ]);
    }

    public function status(ProductStatus $status): static
    {
        return $this->state(fn () => ['status' => $status]);
    }
}
