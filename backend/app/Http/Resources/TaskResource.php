<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class TaskResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'completed' => $this->completed,
            'completed_at' => $this->completed_at?->toISOString(),
            'in_progress' => $this->in_progress,
            'priority' => $this->priority,
            'repeat_mode' => $this->repeat_mode,
            'repeat_rule' => $this->repeat_rule,
            'due_date' => $this->due_date?->format('Y-m-d'),
            'source_note_id' => $this->sourceNote?->id,
            'source_note_title' => $this->sourceNote?->title,
            'steps' => TaskStepResource::collection($this->whenLoaded('steps')),
        ];
    }
}
