<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['name', 'type', 'owner_id'])]
class Workspace extends Model
{
    // Find the private workspace owned by this user.
    public static function personalFor(User $owner): self
    {
        return self::query()->where('owner_id', $owner->id)->where('type', 'personal')->firstOrFail();
    }

    // Shared workspaces are accessible to their owner until memberships are added.
    public function scopeOwnedShared(Builder $query, User $owner): Builder
    {
        return $query->where('owner_id', $owner->id)->where('type', 'shared');
    }

    // Notes stored in this workspace.
    public function notes(): HasMany
    {
        return $this->hasMany(Note::class);
    }

    // Tasks stored in this workspace.
    public function tasks(): HasMany
    {
        return $this->hasMany(Task::class);
    }

    // Tags available within this workspace.
    public function tags(): HasMany
    {
        return $this->hasMany(Tag::class);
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
