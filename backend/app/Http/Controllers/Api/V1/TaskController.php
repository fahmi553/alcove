<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\TaskRequest;
use App\Http\Resources\TaskResource;
use App\Models\Workspace;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

class TaskController
{
    // List tasks in a stable order within the owner's personal workspace.
    public function index(Request $request): AnonymousResourceCollection
    {
        $tasks = Workspace::personalFor($request->user())->tasks()->with('sourceNote:id,title')->orderBy('id')->get();

        return TaskResource::collection($tasks);
    }

    public function store(TaskRequest $request): TaskResource
    {
        $workspace = Workspace::personalFor($request->user());
        $attributes = $request->validated();
        $task = DB::transaction(function () use ($workspace, $attributes) {
            $this->checkSourceNote($workspace, $attributes['source_note_id'] ?? null);
            return $workspace->tasks()->create($attributes);
        });

        return new TaskResource($task->load('sourceNote:id,title'));
    }

    // Look up tasks through the workspace relation to enforce ownership.
    public function update(TaskRequest $request, string $task): TaskResource
    {
        $workspace = Workspace::personalFor($request->user());
        $attributes = $request->validated();
        $record = DB::transaction(function () use ($workspace, $attributes, $task) {
            $this->checkSourceNote($workspace, $attributes['source_note_id'] ?? null);
            $record = $workspace->tasks()->lockForUpdate()->findOrFail($task);
            $record->update($attributes);

            return $record;
        });

        return new TaskResource($record->load('sourceNote:id,title'));
    }

    public function destroy(Request $request, string $task): Response
    {
        Workspace::personalFor($request->user())->tasks()->findOrFail($task)->delete();

        return response()->noContent();
    }

    // Keep the source active and in scope throughout the task write.
    private function checkSourceNote(Workspace $workspace, ?int $noteId): void
    {
        if ($noteId !== null) {
            $workspace->notes()->sharedLock()->findOrFail($noteId);
        }
    }
}
