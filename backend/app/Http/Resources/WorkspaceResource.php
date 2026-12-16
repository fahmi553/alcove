<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class WorkspaceResource extends JsonResource
{
    // Expose the fields needed to identify and display the workspace.
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'type' => $this->type,
            'role' => $this->when($this->type === 'shared', fn () => $this->owner_id === $request->user()->id ? 'owner' : 'member'),
            'members' => $this->whenLoaded('members', fn () => [
                ['id' => $this->owner->id, 'name' => $this->owner->name, 'role' => 'owner'],
                ...$this->members->map(fn ($member) => ['id' => $member->id, 'name' => $member->name, 'role' => 'member'])->all(),
            ]),
        ];
    }
}
