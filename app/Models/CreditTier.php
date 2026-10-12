<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CreditTier extends Model
{
    protected $fillable = ['min_value', 'credits'];
}
