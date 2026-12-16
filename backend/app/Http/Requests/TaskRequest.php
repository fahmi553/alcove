<?php

namespace App\Http\Requests;

use App\Models\Task;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class TaskRequest extends FormRequest
{
    // Validate task changes and allow title-only creation with the default priority.
    public function rules(): array
    {
        return [
            'title' => $this->isMethod('PATCH') ? ['sometimes', 'required', 'string'] : ['required', 'string'],
            'completed' => $this->isMethod('PATCH') ? ['sometimes', 'required', 'boolean'] : ['prohibited'],
            'in_progress' => $this->isMethod('PATCH') ? ['sometimes', 'required', 'boolean'] : ['prohibited'],
            'due_date' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
            'source_note_id' => ['sometimes', 'nullable', 'integer', 'min:1'],
            'priority' => ['sometimes', 'required', 'string', Rule::in(Task::PRIORITIES)],
            'repeat_mode' => ['sometimes', 'nullable', Rule::in([Task::WEEKLY_FIXED, Task::WEEKLY_AFTER_COMPLETION])],
            'completed_on' => $this->isMethod('PATCH') ? ['sometimes', 'required', 'date_format:Y-m-d'] : ['missing'],
        ];
    }
}
