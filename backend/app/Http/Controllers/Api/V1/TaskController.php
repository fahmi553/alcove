<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\TaskRequest;
use App\Http\Resources\TaskResource;
use App\Models\Workspace;
use App\Models\Task;
use App\Services\TaskRecurrence;
use Illuminate\Support\Arr;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class TaskController
{
    // List tasks in a stable order within the owner's personal workspace.
    public function index(Request $request): AnonymousResourceCollection
    {
        $tasks = Workspace::personalFor($request->user())->tasks()->visibleInTaskList()
            ->with('sourceNote:id,title', 'steps')->orderBy('id')->get();

        return TaskResource::collection($tasks);
    }

    public function completedHistory(Request $request): AnonymousResourceCollection
    {
        $tasks = Workspace::personalFor($request->user())->tasks()->inCompletedHistory()
            ->with('sourceNote:id,title', 'steps')
            ->orderByRaw('completed_at IS NULL')
            ->orderByDesc('completed_at')->orderByDesc('id')->paginate(20);

        return TaskResource::collection($tasks);
    }

    public function store(TaskRequest $request): TaskResource
    {
        $workspace = Workspace::personalFor($request->user());
        $attributes = $request->validated();
        $task = DB::transaction(function () use ($workspace, $attributes) {
            $this->checkSourceNote($workspace, $attributes['source_note_id'] ?? null);
            $record = $workspace->tasks()->make($attributes);
            $this->checkRepeatDate($record);
            $record->save();

            return $record;
        });

        return new TaskResource($task->load('sourceNote:id,title', 'steps'));
    }

    // Update the task and its next occurrence in the same transaction.
    public function update(TaskRequest $request, string $task, TaskRecurrence $recurrence): TaskResource
    {
        $workspace = Workspace::personalFor($request->user());
        $attributes = $request->validated();
        [$record, $repeat] = DB::transaction(function () use ($workspace, $attributes, $task, $recurrence) {
            $this->checkSourceNote($workspace, $attributes['source_note_id'] ?? null);
            $record = $workspace->tasks()->lockForUpdate()->findOrFail($task);
            $record->fill(Arr::except($attributes, ['completed_on']));
            if ($record->completed) {
                $record->in_progress = false;
            }
            $this->checkRepeatDate($record);
            $changedCompletion = $record->isDirty('completed');
            if ($changedCompletion) {
                $record->completed_at = $record->completed ? now() : null;
            }
            if ($record->repeat_from_task_id !== null && $record->isDirty()) {
                $record->repeat_touched = true;
            }
            $record->save();

            return [
                $record,
                $changedCompletion ? $recurrence->transition($workspace, $record, $attributes['completed_on'] ?? null) : [],
            ];
        });

        if (isset($repeat['next'])) {
            $repeat['next'] = new TaskResource($repeat['next']->load('sourceNote:id,title', 'steps'));
        }

        return (new TaskResource($record->load('sourceNote:id,title', 'steps')))->additional(['repeat' => (object) $repeat]);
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

    // A fixed schedule needs a date to anchor the next occurrence.
    private function checkRepeatDate(Task $task): void
    {
        if ($task->repeat_rule !== null && $task->repeat_mode !== null) {
            throw ValidationException::withMessages(['repeat_rule' => 'Choose one repeat schedule.']);
        }
        if ($task->repeat_mode === Task::WEEKLY_FIXED && $task->due_date === null) {
            throw ValidationException::withMessages(['due_date' => 'Set a due date for a fixed weekly repeat.']);
        }
        if ($task->repeat_rule !== null && $task->repeat_rule['kind'] !== 'after_completion' && $task->due_date === null) {
            throw ValidationException::withMessages(['due_date' => 'Set a due date for a fixed schedule.']);
        }
    }
}
