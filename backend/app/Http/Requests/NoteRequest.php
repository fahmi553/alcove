<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class NoteRequest extends FormRequest
{
    // Require a title on creation or when replacing it.
    public function rules(): array
    {
        return [
            'title' => $this->isMethod('PATCH') ? ['sometimes', 'required', 'string'] : ['required', 'string'],
            'body' => ['nullable', 'string'],
            'pinned' => $this->isMethod('PATCH') ? ['sometimes', 'boolean'] : ['prohibited'],
            'tags' => ['sometimes', 'array', 'list'],
            'tags.*' => ['required', 'string', 'max:255'],
        ];
    }

    // Represent an explicitly emptied body as plain text.
    public function noteAttributes(): array
    {
        $attributes = $this->safe()->except(['tags']);
        if (array_key_exists('body', $attributes) || $this->isMethod('POST')) {
            $attributes['body'] ??= '';
        }

        return $attributes;
    }
}
