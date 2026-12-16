<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Resources\TaskStepResource;
use App\Models\Task;
use App\Models\Workspace;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class TaskStepController
{
    // Add a step without changing the parent's completion state.
    public function store(Request $request, string $task): TaskStepResource
    {
        $attributes = $request->validate(['title' => ['required', 'string']]);
        $step = DB::transaction(function () use ($request, $task, $attributes) {
            $parent = $this->lockParent($request, $task);
            $step = $parent->steps()->create($attributes);
            $this->protectRepeat($parent);

            return $step;
        });

        return new TaskStepResource($step);
    }

    // Toggle a step inside its parent and workspace.
    public function update(Request $request, string $task, string $step): TaskStepResource
    {
        $attributes = $request->validate(['completed' => ['required', 'boolean']]);
        $record = DB::transaction(function () use ($request, $task, $step, $attributes) {
            $parent = $this->lockParent($request, $task);
            $record = $parent->steps()->findOrFail($step);
            $record->update($attributes);
            if ($record->wasChanged('completed')) {
                $this->protectRepeat($parent);
            }

            return $record;
        });

        return new TaskStepResource($record);
    }

    // Lock the parent first, matching the order used when undoing a repeat.
    private function lockParent(Request $request, string $task): Task
    {
        return Workspace::personalFor($request->user())->tasks()->lockForUpdate()->findOrFail($task);
    }

    private function protectRepeat(Task $task): void
    {
        if ($task->repeat_from_task_id !== null && !$task->repeat_touched) {
            $task->repeat_touched = true;
            $task->save();
        }
    }
}
