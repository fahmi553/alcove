<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['title', 'completed', 'due_date'])]
class Task extends Model
{
    protected $attributes = ['completed' => false, 'due_date' => null];

    protected function casts(): array
    {
        return ['completed' => 'boolean', 'due_date' => 'immutable_date'];
    }
}
