<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class TaskRequest extends FormRequest
{
    // New tasks start open. Updates may change the title or completion state.
    public function rules(): array
    {
        return [
            'title' => $this->isMethod('PATCH') ? ['sometimes', 'required', 'string'] : ['required', 'string'],
            'completed' => $this->isMethod('PATCH') ? ['sometimes', 'required', 'boolean'] : ['prohibited'],
        ];
    }
}
