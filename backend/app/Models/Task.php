<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['title', 'completed', 'due_date', 'source_note_id', 'priority'])]
class Task extends Model
{
    public const PRIORITIES = ['high', 'medium', 'low'];

    protected $attributes = ['completed' => false, 'due_date' => null, 'source_note_id' => null, 'priority' => 'medium'];

    // The active note that supplied the original task text.
    public function sourceNote(): BelongsTo
    {
        return $this->belongsTo(Note::class, 'source_note_id');
    }

    protected function casts(): array
    {
        return ['completed' => 'boolean', 'due_date' => 'immutable_date'];
    }
}
