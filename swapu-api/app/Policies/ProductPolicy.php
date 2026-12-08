<?php

// ============================================================================
// ไฟล์: swapu-api/app/Policies/ProductPolicy.php
// หน้าที่: กฎสิทธิ์ของประกาศ — ใครแก้ไข/ลบประกาศได้ (ใช้ผ่าน $this->authorize / Gate)
// ใช้ที่: ProductController, ProductImageController
// ============================================================================

namespace App\Policies; // ที่อยู่ของคลาส

use App\Models\Product; // Model สินค้า
use App\Models\User; // Model ผู้ใช้

class ProductPolicy
{
    // เจ้าของประกาศหรือแอดมินเท่านั้นที่แก้ไข/ลบได้
    public function update(User $user, Product $product): bool
    {
        return $user->id === $product->user_id || $user->isAdmin(); // เป็นเจ้าของ หรือเป็นแอดมิน
    }

    // ลบได้ = แก้ไขได้ (กฎเดียวกัน)
    public function delete(User $user, Product $product): bool
    {
        return $this->update($user, $product);
    }
}
