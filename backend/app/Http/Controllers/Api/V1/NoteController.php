<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\NoteRequest;
use App\Http\Resources\NoteResource;
use App\Models\Note;
use App\Models\Workspace;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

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
        $filters = $request->validate(['q' => ['nullable', 'string'], 'tag' => ['sometimes', 'integer', 'min:1']]);
        $search = $filters['q'] ?? '';
        $workspace = Workspace::personalFor($request->user());
        $notes = $workspace->notes()
            ->with('tags:id,name')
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

        if (isset($filters['tag'])) {
            $notes->whereHas('tags', fn ($query) => $query
                ->where('tags.workspace_id', $workspace->id)
                ->whereKey($filters['tag']));
        }

        $page = $notes
            ->orderByDesc('pinned')
            ->orderByDesc('updated_at')
            ->orderByDesc('id')
            ->paginate(20)
            ->appends($filters);

        $tags = $workspace->tags()->select(['id', 'name'])
            ->withCount(['notes' => fn ($query) => $query->withTrashed()])
            ->orderBy('normalized_name')->get();

        return NoteResource::collection($page)->additional(['tags' => $tags]);
    }

    // Delete the workspace tag and let the foreign key remove its note links.
    public function destroyTag(Request $request, string $tag): Response
    {
        Workspace::personalFor($request->user())->tags()->findOrFail($tag)->delete();

        return response()->noContent();
    }

    // Create a note in the signed-in user's personal workspace.
    public function store(NoteRequest $request): NoteResource
    {
        $workspace = Workspace::personalFor($request->user());
        $note = DB::transaction(function () use ($workspace, $request): Note {
            $note = $workspace->notes()->create($request->noteAttributes());
            $note->syncTagNames($workspace, $request->validated('tags', []));

            return $note->load('tags');
        });

        return new NoteResource($note);
    }

    // Open a note scoped to the signed-in user's personal workspace.
    public function show(Request $request, string $note): NoteResource
    {
        return new NoteResource(Workspace::personalFor($request->user())->notes()->with('tags')->findOrFail($note));
    }

    // Save edits without allowing a note to move between workspaces.
    public function update(NoteRequest $request, string $note): NoteResource
    {
        $workspace = Workspace::personalFor($request->user());
        $record = DB::transaction(function () use ($workspace, $request, $note): Note {
            $record = $workspace->notes()->lockForUpdate()->findOrFail($note);
            $attributes = $request->noteAttributes();
            $tags = $request->validated('tags');

            if ($tags === null && array_keys($attributes) === ['pinned']) {
                Note::withoutTimestamps(fn () => $record->update($attributes));
            } else {
                $record->update($attributes);
            }
            if ($tags !== null) {
                $record->syncTagNames($workspace, $tags);
            }

            return $record->load('tags');
        });

        return new NoteResource($record);
    }
}
