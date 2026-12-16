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

        if ($next || ($task->repeat_mode === null && $task->repeat_rule === null)) {
            return [];
        }
        if ($completedOn === null) {
            throw ValidationException::withMessages(['completed_on' => 'A completion date is required for a repeating task.']);
        }

        $dueDate = $this->nextDueDate($task, CarbonImmutable::parse($completedOn));
        $next = $workspace->tasks()->make([
            'title' => $task->title,
            'due_date' => $dueDate,
            'priority' => $task->priority,
            'source_note_id' => $task->source_note_id,
            'repeat_mode' => $task->repeat_mode,
            'repeat_rule' => $task->repeat_rule,
        ]);
        $next->repeat_from_task_id = $task->id;
        $next->save();

        // Carry over the checklist in order with every step open.
        $next->steps()->createMany($task->steps()->pluck('title')->map(
            fn (string $title) => ['title' => $title, 'completed' => false],
        )->all());

        return ['next' => $next];
    }

    // Skip missed fixed dates while keeping the original schedule cadence.
    private function nextDueDate(Task $task, CarbonImmutable $completion): CarbonImmutable
    {
        $rule = $task->repeat_rule;
        if ($rule === null) {
            return $task->repeat_mode === Task::WEEKLY_FIXED
                ? $completion->max($task->due_date)->next($task->due_date->dayOfWeek)
                : $completion->addWeek();
        }

        if ($rule['kind'] === 'weekdays') {
            $anchor = $completion->max($task->due_date);
            return min(array_map(fn (int $day) => $anchor->next($day % 7), $rule['weekdays']));
        }

        $fromCompletion = $rule['kind'] === 'after_completion';
        $anchor = $fromCompletion ? $completion : $task->due_date;
        $elapsed = $fromCompletion ? 0 : (int) $anchor->diffInDays($completion->max($anchor));
        $daysPerUnit = $rule['unit'] === 'weeks' ? 7 : 1;
        $availableDays = (int) $anchor->diffInDays($anchor->setDate(9999, 12, 31));
        if ($rule['every'] > intdiv($availableDays, $daysPerUnit)) {
            throw ValidationException::withMessages(['repeat_rule' => 'The next date is outside the supported calendar.']);
        }

        $intervalDays = $rule['every'] * $daysPerUnit;
        $offset = (intdiv($elapsed, $intervalDays) + 1) * $intervalDays;
        if ($offset > $availableDays) {
            throw ValidationException::withMessages(['repeat_rule' => 'The next date is outside the supported calendar.']);
        }

        return $anchor->addDays($offset);
    }
}
