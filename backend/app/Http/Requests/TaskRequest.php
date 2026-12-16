<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class TaskRequest extends FormRequest
{
    // Quick Add takes a title. Updates can also set or clear a due date.
    public function rules(): array
    {
        return [
            'title' => $this->isMethod('PATCH') ? ['sometimes', 'required', 'string'] : ['required', 'string'],
            'completed' => $this->isMethod('PATCH') ? ['sometimes', 'required', 'boolean'] : ['prohibited'],
            'due_date' => $this->isMethod('PATCH') ? ['sometimes', 'nullable', 'date_format:Y-m-d'] : ['prohibited'],
            'source_note_id' => $this->isMethod('PATCH') ? ['missing'] : ['sometimes', 'required', 'integer', 'min:1'],
        ];
    }
}
