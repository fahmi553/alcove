<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['title', 'completed', 'in_progress', 'due_date', 'source_note_id', 'priority', 'repeat_mode', 'repeat_rule'])]
class Task extends Model
{
    public const PRIORITIES = ['high', 'medium', 'low'];
    public const WEEKLY_FIXED = 'weekly_fixed';
    public const WEEKLY_AFTER_COMPLETION = 'weekly_after_completion';
    private const RECENT_COMPLETION_DAYS = 7;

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

    // Open work and recently completed tasks belong in the main views.
    public function scopeVisibleInTaskList(Builder $query): Builder
    {
        return $query->where(fn (Builder $tasks) => $tasks->where('completed', false)
            ->orWhere('completed_at', '>=', now()->subDays(self::RECENT_COMPLETION_DAYS)));
    }

    // Keep older completions and history without a recorded completion time.
    public function scopeInCompletedHistory(Builder $query): Builder
    {
        return $query->where('completed', true)->where(fn (Builder $tasks) => $tasks
            ->whereNull('completed_at')->orWhere('completed_at', '<', now()->subDays(self::RECENT_COMPLETION_DAYS)));
    }

    protected function casts(): array
    {
        return [
            'completed' => 'boolean',
            'completed_at' => 'immutable_datetime',
            'in_progress' => 'boolean',
            'due_date' => 'immutable_date',
            'repeat_touched' => 'boolean',
            'repeat_rule' => 'array',
        ];
    }
}
