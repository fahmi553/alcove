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
        $tasks = Workspace::personalFor($request->user())->tasks()->with('sourceNote:id')->orderBy('id')->get();

        return TaskResource::collection($tasks);
    }

    public function store(TaskRequest $request): TaskResource
    {
        $workspace = Workspace::personalFor($request->user());
        $attributes = $request->validated();
        $task = DB::transaction(function () use ($workspace, $attributes) {
            if (isset($attributes['source_note_id'])) {
                $workspace->notes()->sharedLock()->findOrFail($attributes['source_note_id']);
            }

            return $workspace->tasks()->create($attributes);
        });

        return new TaskResource($task->load('sourceNote:id'));
    }

    // Look up tasks through the workspace relation to enforce ownership.
    public function update(TaskRequest $request, string $task): TaskResource
    {
        $record = Workspace::personalFor($request->user())->tasks()->findOrFail($task);
        $record->update($request->validated());

        return new TaskResource($record->refresh()->load('sourceNote:id'));
    }

    public function destroy(Request $request, string $task): Response
    {
        Workspace::personalFor($request->user())->tasks()->findOrFail($task)->delete();

        return response()->noContent();
    }
}
