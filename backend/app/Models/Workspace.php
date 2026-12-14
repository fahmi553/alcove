<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['name', 'type', 'owner_id'])]
class Workspace extends Model
{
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
