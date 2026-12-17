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
use Illuminate\Support\Facades\Gate;

class NoteController
{
    // List workspace notes that are still within the recovery window.
    public function trash(Request $request): AnonymousResourceCollection
    {
        $workspace = $this->workspace($request);
        $notes = $workspace->notes()->onlyTrashed()
            ->when($workspace->owner_id !== $request->user()->id, fn ($query) => $query
                ->where('author_id', $request->user()->id)->where('moderated_in_trash', false))
            ->where('deleted_at', '>', now()->subDays(Note::TRASH_RETENTION_DAYS))
            ->orderByDesc('deleted_at')
            ->orderByDesc('id')
            ->paginate(20, ['id', 'author_id', 'title', 'pinned', 'updated_at', 'deleted_at']);

        return NoteResource::collection($notes);
    }

    // Move a note to Trash without changing its last edit time.
    public function destroy(Request $request): Response
    {
        $workspace = $this->workspace($request);
        $record = $workspace->notes()->findOrFail($request->route('note'));
        Gate::authorize('delete', [$record, $workspace]);
        if ($workspace->type === 'shared') {
            // Store the moderation flag and Trash state together.
            $workspace->notes()->whereKey($record->id)->toBase()->update([
                'deleted_at' => now(),
                'moderated_in_trash' => $record->author_id !== $request->user()->id,
            ]);
        } else {
            Note::withoutTimestamps(fn () => $record->delete());
        }

        return response()->noContent();
    }

    // Restore only a recoverable note from the signed-in user's workspace.
    public function restore(Request $request): Response
    {
        $workspace = $this->workspace($request);
        $restored = $workspace->notes()->onlyTrashed()
            ->when($workspace->owner_id !== $request->user()->id, fn ($query) => $query
                ->where('author_id', $request->user()->id)->where('moderated_in_trash', false))
            ->whereKey($request->route('note'))
            ->where('deleted_at', '>', now()->subDays(Note::TRASH_RETENTION_DAYS))
            ->toBase()->update(['deleted_at' => null, 'moderated_in_trash' => false]);

        abort_if($restored === 0, 404);

        return response()->noContent();
    }

    // List pinned notes first, then order each group by last edit.
    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate(['q' => ['nullable', 'string'], 'tag' => ['sometimes', 'integer', 'min:1']]);
        $search = $filters['q'] ?? '';
        $workspace = $this->workspace($request);
        $notes = $workspace->notes()
            ->with('tags:id,name')
            ->select(['id', 'author_id', 'title', 'pinned', 'updated_at'])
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
    public function destroyTag(Request $request): Response
    {
        $this->workspace($request)->tags()->findOrFail($request->route('tag'))->delete();

        return response()->noContent();
    }

    // Create a note in the current workspace.
    public function store(NoteRequest $request): NoteResource
    {
        $workspace = $this->workspace($request);
        $note = DB::transaction(function () use ($workspace, $request): Note {
            $note = $workspace->notes()->make($request->noteAttributes());
            if ($workspace->type === 'shared') {
                $note->author_id = $request->user()->id;
            }
            $note->save();
            $note->syncTagNames($workspace, $request->validated('tags', []));

            return $note->load('tags');
        });

        return new NoteResource($note);
    }

    // Open a note scoped to the current workspace.
    public function show(Request $request): NoteResource
    {
        return new NoteResource($this->workspace($request)->notes()->with('tags')->findOrFail($request->route('note')));
    }

    // Save edits without allowing a note to move between workspaces.
    public function update(NoteRequest $request): NoteResource
    {
        $workspace = $this->workspace($request);
        $record = DB::transaction(function () use ($workspace, $request): Note {
            $record = $workspace->notes()->lockForUpdate()->findOrFail($request->route('note'));
            Gate::authorize('update', [$record, $workspace]);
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

    // Resolve workspace access before looking up any note or tag.
    private function workspace(Request $request): Workspace
    {
        $id = $request->route('notesWorkspace');
        $workspace = $id === null
            ? Workspace::personalFor($request->user())
            : Workspace::accessibleShared($request->user())->findOrFail($id);

        // Resources receive the original request, even when an action uses a FormRequest.
        request()->attributes->set(Workspace::class, $workspace);

        return $workspace;
    }
}
