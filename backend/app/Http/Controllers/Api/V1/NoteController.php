<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\NoteRequest;
use App\Http\Resources\NoteResource;
use App\Models\Note;
use App\Models\Workspace;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class NoteController
{
    // List pinned notes first, then order each group by last edit.
    public function index(Request $request): AnonymousResourceCollection
    {
        $notes = Workspace::personalFor($request->user())->notes()
            ->orderByDesc('pinned')
            ->orderByDesc('updated_at')
            ->orderByDesc('id')
            ->paginate(20, ['id', 'title', 'pinned', 'updated_at']);

        return NoteResource::collection($notes);
    }

    // Create a note in the signed-in user's personal workspace.
    public function store(NoteRequest $request): NoteResource
    {
        $note = Workspace::personalFor($request->user())->notes()->create($request->noteAttributes());

        return new NoteResource($note);
    }

    // Open a note scoped to the signed-in user's personal workspace.
    public function show(Request $request, string $note): NoteResource
    {
        return new NoteResource(Workspace::personalFor($request->user())->notes()->findOrFail($note));
    }

    // Save edits without allowing a note to move between workspaces.
    public function update(NoteRequest $request, string $note): NoteResource
    {
        $record = Workspace::personalFor($request->user())->notes()->findOrFail($note);
        $attributes = $request->noteAttributes();

        if (array_keys($attributes) === ['pinned']) {
            Note::withoutTimestamps(fn () => $record->update($attributes));
        } else {
            $record->update($attributes);
        }

        return new NoteResource($record);
    }
}
