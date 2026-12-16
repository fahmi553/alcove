<?php

namespace App\Services;

use App\Models\Task;
use App\Models\Workspace;
use Carbon\CarbonImmutable;
use Illuminate\Validation\ValidationException;

class TaskRecurrence
{
    // Reconcile a completion transition while the parent task is locked.
    public function transition(Workspace $workspace, Task $task, ?string $completedOn): array
    {
        $next = $workspace->tasks()->where('repeat_from_task_id', $task->id)->lockForUpdate()->first();

        if (!$task->completed) {
            if (!$next) {
                return [];
            }
            if ($next->repeat_touched || $next->completed) {
                return ['kept_next' => true];
            }

            $next->delete();
            return ['removed_id' => $next->id];
        }

        if ($next || $task->repeat_mode === null) {
            return [];
        }
        if ($completedOn === null) {
            throw ValidationException::withMessages(['completed_on' => 'A completion date is required for a repeating task.']);
        }

        $completion = CarbonImmutable::parse($completedOn);
        // Fixed repeats skip missed weeks without moving the scheduled weekday.
        $dueDate = $task->repeat_mode === Task::WEEKLY_FIXED
            ? $completion->max($task->due_date)->next($task->due_date->dayOfWeek)
            : $completion->addWeek();
        $next = $workspace->tasks()->make([
            'title' => $task->title,
            'due_date' => $dueDate,
            'priority' => $task->priority,
            'source_note_id' => $task->source_note_id,
            'repeat_mode' => $task->repeat_mode,
        ]);
        $next->repeat_from_task_id = $task->id;
        $next->save();

        // Carry over the checklist in order with every step open.
        $next->steps()->createMany($task->steps()->pluck('title')->map(
            fn (string $title) => ['title' => $title, 'completed' => false],
        )->all());

        return ['next' => $next];
    }
}
