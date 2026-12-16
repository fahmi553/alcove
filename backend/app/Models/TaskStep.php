<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['title', 'completed'])]
class TaskStep extends Model
{
    protected $attributes = ['completed' => false];

    protected function casts(): array
    {
        return ['completed' => 'boolean'];
    }
}
