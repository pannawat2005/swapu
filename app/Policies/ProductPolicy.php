<?php

namespace App\Policies;

use App\Models\Product;
use App\Models\User;

class ProductPolicy
{
    // เจ้าของประกาศหรือแอดมินเท่านั้นที่แก้ไข/ลบได้
    public function update(User $user, Product $product): bool
    {
        return $user->id === $product->user_id || $user->isAdmin();
    }

    public function delete(User $user, Product $product): bool
    {
        return $this->update($user, $product);
    }
}
