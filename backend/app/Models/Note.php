<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['title', 'body', 'pinned'])]
class Note extends Model
{
    protected $attributes = ['pinned' => false];
    protected $casts = ['pinned' => 'boolean'];

    // Workspace that owns the note.
    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }
}
