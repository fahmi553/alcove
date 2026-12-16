<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Str;

class NoteResource extends JsonResource
{
    // Omit the body when the list query has not selected it.
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'body' => $this->whenHas('body'),
            'excerpt' => $this->whenHas('excerpt', fn () => Str::squish($this->excerpt)),
            'pinned' => $this->pinned,
            'updated_at' => $this->updated_at,
            'deleted_at' => $this->whenHas('deleted_at'),
            'tags' => $this->whenLoaded('tags', fn () => $this->tags->map->only(['id', 'name'])->values()),
        ];
    }
}
