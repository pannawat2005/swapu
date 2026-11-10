<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class UserBlock extends Model
{
    protected $guarded = [];

    /** การบล็อกระหว่างสองคน ไม่ว่าใครบล็อกใคร */
    public function scopeBetween(Builder $query, int $a, int $b): Builder
    {
        return $query->where(fn ($q) => $q
            ->where(fn ($w) => $w->where('blocker_id', $a)->where('blocked_id', $b))
            ->orWhere(fn ($w) => $w->where('blocker_id', $b)->where('blocked_id', $a)));
    }
}
