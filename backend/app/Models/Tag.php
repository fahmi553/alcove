<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

#[Fillable(['normalized_name', 'name'])]
class Tag extends Model
{
    public $timestamps = false;

    // Notes that use this tag.
    public function notes(): BelongsToMany
    {
        return $this->belongsToMany(Note::class);
    }
}
