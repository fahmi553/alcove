<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['name', 'type', 'owner_id'])]
class Workspace extends Model
{
    // Notes stored in this workspace.
    public function notes(): HasMany
    {
        return $this->hasMany(Note::class);
    }

    // Provision the owner's private workspace during registration.
    public static function createPersonalFor(User $owner): self
    {
        return self::create([
            'name' => 'Personal Workspace',
            'type' => 'personal',
            'owner_id' => $owner->id,
        ]);
    }
}
