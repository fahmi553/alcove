<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Workspace;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PersonalTasksApiTest extends TestCase
{
    use RefreshDatabase;

    private const TASKS = '/api/v1/workspaces/personal/tasks';

    public function test_completed_history_uses_the_completion_time_and_keeps_legacy_tasks(): void
    {
        $this->freezeSecond();
        $owner = User::factory()->create();
        $workspace = Workspace::createPersonalFor($owner);
        $other = Workspace::createPersonalFor(User::factory()->create());
        $open = $workspace->tasks()->create(['title' => 'Open']);
        $recent = $workspace->tasks()->create(['title' => 'Recent']);
        $older = $workspace->tasks()->create(['title' => 'Older', 'completed' => true]);
        $older->forceFill(['completed_at' => now()->subDays(7)->subSecond()])->save();
        $legacy = $workspace->tasks()->create(['title' => 'Legacy', 'completed' => true]);
        $other->tasks()->create(['title' => 'Private', 'completed' => true]);
        $this->actingAs($owner, 'web');

        $recentPath = self::TASKS.'/'.$recent->id;
        $completion = $this->patchJson($recentPath, ['completed' => true])->assertOk()->json('data.completed_at');
        $this->assertNotNull($completion);
        $this->patchJson($recentPath, ['title' => 'Updated recent title'])
            ->assertOk()->assertJsonPath('data.completed_at', $completion);
        $this->getJson(self::TASKS)->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.id', $open->id)->assertJsonPath('data.1.id', $recent->id);

        $historyPath = self::TASKS.'/completed-history';
        $this->getJson($historyPath)->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.id', $older->id)->assertJsonPath('data.1.id', $legacy->id)
            ->assertJsonPath('meta.current_page', 1);

        $this->travel(7)->days();
        $this->getJson(self::TASKS)->assertJsonCount(2, 'data');
        $this->travel(1)->seconds();
        $this->getJson(self::TASKS)->assertJsonCount(1, 'data');
        $this->getJson($historyPath)->assertJsonCount(3, 'data')->assertJsonPath('data.0.id', $recent->id);
        $this->patchJson($recentPath, ['completed' => false])->assertOk()->assertJsonPath('data.completed_at', null);
        $this->getJson($historyPath)->assertJsonCount(2, 'data');
    }

    public function test_expanded_repeat_rules_schedule_the_next_occurrence(): void
    {
        $owner = User::factory()->create();
        Workspace::createPersonalFor($owner);
        $this->actingAs($owner, 'web');

        $cases = [
            [['kind' => 'interval', 'every' => 1, 'unit' => 'days'], '2026-12-07', '2026-12-24'],
            [['kind' => 'interval', 'every' => 3, 'unit' => 'days'], '2026-12-07', '2026-12-25'],
            [['kind' => 'interval', 'every' => 2, 'unit' => 'weeks'], '2026-12-07', '2027-01-04'],
            [['kind' => 'weekdays', 'weekdays' => [1, 3, 5]], '2026-12-07', '2026-12-25'],
            [['kind' => 'after_completion', 'every' => 3, 'unit' => 'days'], null, '2026-12-26'],
        ];

        foreach ($cases as [$rule, $firstDate, $nextDate]) {
            $id = $this->postJson(self::TASKS, ['title' => 'Chore', 'due_date' => $firstDate, 'repeat_rule' => $rule])
                ->assertCreated()->json('data.id');
            $this->patchJson(self::TASKS.'/'.$id, ['completed' => true, 'completed_on' => '2026-12-23'])
                ->assertOk()->assertJsonPath('repeat.next.due_date', $nextDate)
                ->assertJsonPath('repeat.next.repeat_rule', $rule);
        }
    }

    public function test_custom_repeat_rules_validate_required_fields(): void
    {
        $owner = User::factory()->create();
        Workspace::createPersonalFor($owner);
        $this->actingAs($owner, 'web');

        $this->postJson(self::TASKS, ['title' => 'Chore', 'repeat_rule' => ['kind' => 'weekdays', 'weekdays' => []]])
            ->assertUnprocessable()->assertJsonValidationErrors('repeat_rule.weekdays');
        $this->postJson(self::TASKS, ['title' => 'Chore', 'repeat_rule' => ['kind' => 'interval', 'every' => 0]])
            ->assertUnprocessable()->assertJsonValidationErrors(['repeat_rule.every', 'repeat_rule.unit']);
        $this->postJson(self::TASKS, ['title' => 'Chore', 'repeat_rule' => ['kind' => 'weekdays', 'weekdays' => [1, 3]]])
            ->assertUnprocessable()->assertJsonValidationErrors('due_date');
    }

    public function test_task_details_can_be_set_on_creation(): void
    {
        $owner = User::factory()->create();
        $workspace = Workspace::createPersonalFor($owner);
        $note = $workspace->notes()->create(['title' => 'Chores', 'body' => '']);
        $this->actingAs($owner, 'web');

        $this->postJson(self::TASKS, ['title' => 'Take out bins', 'repeat_mode' => 'weekly_fixed'])
            ->assertUnprocessable()->assertJsonValidationErrors('due_date');
        $this->postJson(self::TASKS, [
            'title' => 'Take out bins',
            'priority' => 'high',
            'due_date' => '2026-12-21',
            'repeat_mode' => 'weekly_fixed',
            'source_note_id' => $note->id,
        ])->assertCreated()
            ->assertJsonPath('data.priority', 'high')
            ->assertJsonPath('data.due_date', '2026-12-21')
            ->assertJsonPath('data.repeat_mode', 'weekly_fixed')
            ->assertJsonPath('data.source_note_id', $note->id);
    }

    public function test_tasks_can_move_between_board_columns(): void
    {
        $owner = User::factory()->create();
        Workspace::createPersonalFor($owner);
        $this->actingAs($owner, 'web');

        $id = $this->postJson(self::TASKS, ['title' => 'Renew passport'])
            ->assertCreated()->assertJsonPath('data.in_progress', false)->json('data.id');
        $path = self::TASKS.'/'.$id;
        $this->patchJson($path, ['completed' => false, 'in_progress' => true])
            ->assertOk()->assertJsonPath('data.in_progress', true)->assertJsonPath('data.completed', false);
        $this->getJson(self::TASKS)->assertJsonPath('data.0.in_progress', true);
        $this->patchJson($path, ['completed' => true])
            ->assertOk()->assertJsonPath('data.in_progress', false)->assertJsonPath('data.completed', true);
        $this->patchJson($path, ['completed' => false, 'in_progress' => false])
            ->assertOk()->assertJsonPath('data.in_progress', false)->assertJsonPath('data.completed', false);
    }

    public function test_steps_stay_with_their_parent_and_do_not_complete_it(): void
    {
        $owner = User::factory()->create();
        $workspace = Workspace::createPersonalFor($owner);
        $other = User::factory()->create();
        Workspace::createPersonalFor($other);
        $task = $workspace->tasks()->create(['title' => 'Renew passport']);
        $unrelated = $workspace->tasks()->create(['title' => 'Book flight']);
        $steps = self::TASKS.'/'.$task->id.'/steps';
        $this->actingAs($owner, 'web');

        $step = $this->postJson($steps, ['title' => 'Take a photo'])
            ->assertCreated()->assertJsonPath('data.completed', false)->json('data.id');
        $this->patchJson($steps.'/'.$step, ['completed' => true])->assertJsonPath('data.completed', true);
        $this->getJson(self::TASKS)
            ->assertJsonPath('data.0.completed', false)
            ->assertJsonPath('data.0.steps.0.completed', true);
        $this->patchJson(self::TASKS.'/'.$unrelated->id.'/steps/'.$step, ['completed' => false])->assertNotFound();
        $this->patchJson($steps.'/'.$step, ['completed' => false])->assertJsonPath('data.completed', false);

        $this->app['auth']->forgetGuards();
        $this->actingAs($other, 'web')->patchJson($steps.'/'.$step, ['completed' => true])->assertNotFound();
        $this->postJson($steps, ['title' => 'Foreign step'])->assertNotFound();
    }

    public function test_fixed_weekly_tasks_skip_missed_dates_and_undo_an_untouched_repeat(): void
    {
        $owner = User::factory()->create();
        $workspace = Workspace::createPersonalFor($owner);
        $note = $workspace->notes()->create(['title' => 'Household', 'body' => '']);
        $task = $workspace->tasks()->create([
            'title' => 'Take out the bins',
            'due_date' => '2026-12-07',
            'repeat_mode' => 'weekly_fixed',
            'priority' => 'high',
            'source_note_id' => $note->id,
        ]);
        $path = self::TASKS.'/'.$task->id;
        $this->actingAs($owner, 'web');

        $this->patchJson($path, ['completed' => true])->assertUnprocessable();
        $this->assertFalse($task->refresh()->completed);
        $task->steps()->createMany([
            ['title' => 'Empty the indoor bins', 'completed' => true],
            ['title' => 'Put the bins out'],
        ]);
        $finish = ['completed' => true, 'completed_on' => '2026-12-23'];
        $next = $this->patchJson($path, $finish)->assertOk()
            ->assertJsonPath('repeat.next.due_date', '2026-12-28')
            ->assertJsonPath('repeat.next.priority', 'high')
            ->assertJsonPath('repeat.next.source_note_id', $note->id)
            ->assertJsonPath('data.steps.0.completed', true)
            ->assertJsonPath('data.steps.1.completed', false)
            ->assertJsonCount(2, 'repeat.next.steps')
            ->assertJsonPath('repeat.next.steps.0.title', 'Empty the indoor bins')
            ->assertJsonPath('repeat.next.steps.0.completed', false)
            ->assertJsonPath('repeat.next.steps.1.title', 'Put the bins out')
            ->assertJsonPath('repeat.next.steps.1.completed', false)
            ->json('repeat.next.id');
        $this->patchJson($path, $finish)->assertOk();
        $this->getJson(self::TASKS)->assertJsonCount(2, 'data');
        $this->patchJson($path, ['completed' => false])->assertJsonPath('repeat.removed_id', $next);
        $this->assertDatabaseMissing('tasks', ['id' => $next]);
        $this->assertDatabaseMissing('task_steps', ['task_id' => $next]);
        $replacement = $this->patchJson($path, $finish)
            ->assertJsonPath('repeat.next.due_date', '2026-12-28')->json('repeat.next.id');
        $this->getJson(self::TASKS)->assertJsonCount(2, 'data');
        $this->postJson(self::TASKS.'/'.$replacement.'/steps', ['title' => 'Check recycling'])->assertCreated();
        $this->patchJson($path, ['completed' => false])->assertJsonPath('repeat.kept_next', true);
        $this->assertDatabaseHas('tasks', ['id' => $replacement]);
    }

    public function test_completion_based_repeat_preserves_an_edited_successor_when_reopened(): void
    {
        $owner = User::factory()->create();
        $workspace = Workspace::createPersonalFor($owner);
        $task = $workspace->tasks()->create(['title' => 'Water plants']);
        $path = self::TASKS.'/'.$task->id;
        $this->actingAs($owner, 'web');

        $this->patchJson($path, ['repeat_mode' => 'weekly_fixed'])->assertUnprocessable();
        $this->patchJson($path, ['repeat_mode' => 'weekly_after_completion'])->assertOk();
        $task->steps()->create(['title' => 'Check the soil', 'completed' => true]);
        $finish = ['completed' => true, 'completed_on' => '2026-12-23'];
        $next = $this->patchJson($path, $finish)
            ->assertJsonPath('repeat.next.due_date', '2026-12-30')
            ->assertJsonPath('repeat.next.steps.0.title', 'Check the soil')
            ->assertJsonPath('repeat.next.steps.0.completed', false)
            ->json('repeat.next.id');
        $this->patchJson(self::TASKS.'/'.$next, ['title' => 'Water balcony plants'])->assertOk();
        $this->patchJson($path, ['completed' => false])->assertJsonPath('repeat.kept_next', true);
        $this->patchJson($path, $finish)->assertOk();
        $this->assertDatabaseHas('tasks', ['id' => $next, 'title' => 'Water balcony plants']);
        $this->getJson(self::TASKS)->assertJsonCount(2, 'data');
    }

    public function test_tasks_default_to_medium_priority_and_accept_only_supported_priorities(): void
    {
        $owner = User::factory()->create();
        Workspace::createPersonalFor($owner);
        $this->actingAs($owner, 'web');

        $id = $this->postJson(self::TASKS, ['title' => 'Renew passport'])
            ->assertCreated()->assertJsonPath('data.priority', 'medium')->json('data.id');
        $path = self::TASKS.'/'.$id;
        $this->patchJson($path, ['priority' => 'high'])->assertOk()->assertJsonPath('data.priority', 'high');
        $this->patchJson($path, ['priority' => 'urgent'])->assertUnprocessable();
        $this->patchJson($path, ['completed' => true])->assertOk()->assertJsonPath('data.priority', 'high');
        $this->patchJson($path, ['priority' => 'low'])->assertOk()->assertJsonPath('data.priority', 'low');
    }

    public function test_owner_can_create_rename_complete_reopen_and_delete_a_task(): void
    {
        $owner = User::factory()->create();
        Workspace::createPersonalFor($owner);
        $this->actingAs($owner, 'web');

        $this->postJson(self::TASKS, ['title' => '   '])->assertUnprocessable();
        $id = $this->postJson(self::TASKS, ['title' => 'Renew passport'])
            ->assertCreated()->assertJsonPath('data.completed', false)->json('data.id');
        $path = self::TASKS.'/'.$id;
        $this->patchJson($path, ['title' => 'Renew my passport'])
            ->assertOk()->assertJsonPath('data.title', 'Renew my passport');
        $this->patchJson($path, ['completed' => true])->assertOk()->assertJsonPath('data.completed', true);
        $this->patchJson($path, ['completed' => false])->assertOk()->assertJsonPath('data.completed', false);
        $this->getJson(self::TASKS)->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $id);
        $this->deleteJson($path)->assertNoContent();
        $this->getJson(self::TASKS)->assertJsonCount(0, 'data');
    }

    public function test_tasks_require_authentication_and_do_not_cross_workspaces(): void
    {
        $owner = User::factory()->create();
        $workspace = Workspace::createPersonalFor($owner);
        $other = User::factory()->create();
        Workspace::createPersonalFor($other);
        $task = $workspace->tasks()->create(['title' => 'Private task']);
        $path = self::TASKS.'/'.$task->id;

        $this->getJson(self::TASKS)->assertUnauthorized();
        $this->actingAs($other, 'web')->getJson(self::TASKS)->assertJsonCount(0, 'data');
        $this->patchJson($path, ['completed' => true])->assertNotFound();
        $this->deleteJson($path)->assertNotFound();
        $this->assertDatabaseHas('tasks', ['id' => $task->id, 'completed' => false]);
    }

    public function test_due_dates_are_optional_date_only_and_survive_completion(): void
    {
        $owner = User::factory()->create();
        Workspace::createPersonalFor($owner);
        $this->actingAs($owner, 'web');

        $id = $this->postJson(self::TASKS, ['title' => 'Renew passport'])
            ->assertCreated()->assertJsonPath('data.due_date', null)->json('data.id');
        $path = self::TASKS.'/'.$id;

        $this->patchJson($path, ['due_date' => '2026-02-30'])->assertUnprocessable();
        $this->patchJson($path, ['due_date' => '2026-12-18T00:00:00Z'])->assertUnprocessable();
        $this->patchJson($path, ['due_date' => '2026-12-18'])
            ->assertOk()->assertJsonPath('data.due_date', '2026-12-18');
        $this->patchJson($path, ['completed' => true])
            ->assertOk()->assertJsonPath('data.due_date', '2026-12-18');
        $this->patchJson($path, ['due_date' => null])->assertOk()->assertJsonPath('data.due_date', null);
    }

    public function test_a_task_can_only_link_to_an_active_note_in_its_workspace(): void
    {
        $owner = User::factory()->create();
        $workspace = Workspace::createPersonalFor($owner);
        $otherWorkspace = Workspace::createPersonalFor(User::factory()->create());
        $note = $workspace->notes()->create(['title' => 'Trip', 'body' => 'Renew passport']);
        $foreignNote = $otherWorkspace->notes()->create(['title' => 'Private', 'body' => '']);
        $this->actingAs($owner, 'web');

        $this->postJson(self::TASKS, ['title' => 'Foreign task', 'source_note_id' => $foreignNote->id])
            ->assertNotFound();
        $this->postJson(self::TASKS, ['title' => 'Renew passport', 'source_note_id' => $note->id])
            ->assertCreated()->assertJsonPath('data.source_note_id', $note->id);
        $this->getJson(self::TASKS)->assertJsonCount(1, 'data')->assertJsonPath('data.0.source_note_id', $note->id);

        $note->delete();
        $this->getJson(self::TASKS)->assertJsonPath('data.0.source_note_id', null);
        $this->postJson(self::TASKS, ['title' => 'Trashed note task', 'source_note_id' => $note->id])
            ->assertNotFound();
        $note->restore();
        $this->getJson(self::TASKS)->assertJsonPath('data.0.source_note_id', $note->id);
        $note->forceDelete();
        $this->getJson(self::TASKS)->assertJsonCount(1, 'data')->assertJsonPath('data.0.source_note_id', null);
    }

    public function test_an_existing_task_can_replace_or_clear_its_source_note(): void
    {
        $owner = User::factory()->create();
        $workspace = Workspace::createPersonalFor($owner);
        $other = Workspace::createPersonalFor(User::factory()->create());
        $first = $workspace->notes()->create(['title' => 'Trip', 'body' => '']);
        $second = $workspace->notes()->create(['title' => 'Passport details', 'body' => '']);
        $foreign = $other->notes()->create(['title' => 'Private', 'body' => '']);
        $task = $workspace->tasks()->create(['title' => 'Renew passport', 'completed' => true, 'due_date' => '2026-12-18']);
        $path = self::TASKS.'/'.$task->id;

        $this->actingAs($owner, 'web')->patchJson($path, ['source_note_id' => $first->id])
            ->assertOk()->assertJsonPath('data.source_note_title', 'Trip');
        $this->patchJson($path, ['source_note_id' => $foreign->id])->assertNotFound();
        $this->patchJson($path, ['source_note_id' => $second->id])
            ->assertOk()->assertJsonPath('data.source_note_id', $second->id);
        $this->patchJson($path, ['source_note_id' => null])
            ->assertOk()->assertJsonPath('data.source_note_id', null)
            ->assertJsonPath('data.title', 'Renew passport')
            ->assertJsonPath('data.completed', true)
            ->assertJsonPath('data.due_date', '2026-12-18');
    }
}
