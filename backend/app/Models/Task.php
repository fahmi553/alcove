<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['title', 'completed', 'in_progress', 'due_date', 'source_note_id', 'priority', 'repeat_mode', 'repeat_rule'])]
class Task extends Model
{
    public const PRIORITIES = ['high', 'medium', 'low'];
    public const WEEKLY_FIXED = 'weekly_fixed';
    public const WEEKLY_AFTER_COMPLETION = 'weekly_after_completion';

    protected $attributes = [
        'completed' => false,
        'in_progress' => false,
        'due_date' => null,
        'source_note_id' => null,
        'priority' => 'medium',
        'repeat_mode' => null,
        'repeat_rule' => null,
        'repeat_touched' => false,
    ];

    // The active note that supplied the original task text.
    public function sourceNote(): BelongsTo
    {
        return $this->belongsTo(Note::class, 'source_note_id');
    }

    // Keep steps in the order they were added.
    public function steps(): HasMany
    {
        return $this->hasMany(TaskStep::class)->orderBy('id');
    }

    protected function casts(): array
    {
        return [
            'completed' => 'boolean',
            'in_progress' => 'boolean',
            'due_date' => 'immutable_date',
            'repeat_touched' => 'boolean',
            'repeat_rule' => 'array',
        ];
    }
}
