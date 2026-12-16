<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\MassPrunable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

#[Fillable(['title', 'body', 'pinned'])]
class Note extends Model
{
    use MassPrunable, SoftDeletes;

    public const TRASH_RETENTION_DAYS = 30;

    protected $attributes = ['pinned' => false];
    protected $casts = ['pinned' => 'boolean'];

    // Workspace that owns the note.
    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }

    // Tags assigned to this note.
    public function tags(): BelongsToMany
    {
        return $this->belongsToMany(Tag::class)->orderBy('tags.normalized_name');
    }

    // Reuse workspace tags case-insensitively and replace this note's assignments.
    public function syncTagNames(Workspace $workspace, array $names): void
    {
        $ids = [];
        foreach ($names as $name) {
            $tag = $workspace->tags()->firstOrCreate(
                ['normalized_name' => Str::lower($name)],
                ['name' => $name],
            );
            $ids[] = $tag->id;
        }
        $this->tags()->sync($ids);
    }

    // Permanently remove expired personal notes when the scheduler runs.
    public function prunable(): Builder
    {
        return self::onlyTrashed()
            ->where('deleted_at', '<=', now()->subDays(self::TRASH_RETENTION_DAYS))
            ->whereHas('workspace', fn (Builder $query) => $query->where('type', 'personal'));
    }
}
