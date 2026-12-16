<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\NoteRequest;
use App\Http\Resources\NoteResource;
use App\Models\Note;
use App\Models\Workspace;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

class NoteController
{
    // List personal notes that are still within the recovery window.
    public function trash(Request $request): AnonymousResourceCollection
    {
        $notes = Workspace::personalFor($request->user())->notes()->onlyTrashed()
            ->where('deleted_at', '>', now()->subDays(Note::TRASH_RETENTION_DAYS))
            ->orderByDesc('deleted_at')
            ->orderByDesc('id')
            ->paginate(20, ['id', 'title', 'pinned', 'updated_at', 'deleted_at']);

        return NoteResource::collection($notes);
    }

    // Move a note to Trash without changing its last edit time.
    public function destroy(Request $request, string $note): Response
    {
        $record = Workspace::personalFor($request->user())->notes()->findOrFail($note);
        Note::withoutTimestamps(fn () => $record->delete());

        return response()->noContent();
    }

    // Restore only a recoverable note from the signed-in user's workspace.
    public function restore(Request $request, string $note): Response
    {
        $restored = Workspace::personalFor($request->user())->notes()->onlyTrashed()
            ->whereKey($note)
            ->where('deleted_at', '>', now()->subDays(Note::TRASH_RETENTION_DAYS))
            ->toBase()->update(['deleted_at' => null]);

        abort_if($restored === 0, 404);

        return response()->noContent();
    }

    // List pinned notes first, then order each group by last edit.
    public function index(Request $request): AnonymousResourceCollection
    {
        $search = $request->validate(['q' => ['nullable', 'string']])['q'] ?? '';
        $notes = Workspace::personalFor($request->user())->notes()
            ->select(['id', 'title', 'pinned', 'updated_at'])
            ->selectRaw('substr(body, 1, 160) as excerpt');

        if ($search !== '') {
            // Treat LIKE wildcards as literal characters in the search text.
            $pattern = '%'.strtr($search, ['!' => '!!', '%' => '!%', '_' => '!_']).'%';
            $notes->where(function ($query) use ($pattern): void {
                $query->whereRaw("lower(title) LIKE lower(?) ESCAPE '!'", [$pattern])
                    ->orWhereRaw("lower(body) LIKE lower(?) ESCAPE '!'", [$pattern]);
            });
        }

        $page = $notes
            ->orderByDesc('pinned')
            ->orderByDesc('updated_at')
            ->orderByDesc('id')
            ->paginate(20)
            ->appends(['q' => $search]);

        return NoteResource::collection($page);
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
