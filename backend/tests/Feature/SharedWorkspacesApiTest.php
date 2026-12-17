<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Workspace;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SharedWorkspacesApiTest extends TestCase
{
    use RefreshDatabase;

    private const SHARED = '/api/v1/workspaces/shared';
    private const INVITATIONS = '/api/v1/workspace-invitations';

    public function test_owners_can_remove_members_and_members_can_leave_without_losing_personal_workspaces(): void
    {
        $owner = User::factory()->create();
        $first = User::factory()->create();
        $second = User::factory()->create();
        $firstPersonal = Workspace::createPersonalFor($first);
        $secondPersonal = Workspace::createPersonalFor($second);
        $workspace = Workspace::create(['name' => 'Family', 'type' => 'shared', 'owner_id' => $owner->id]);
        $workspace->members()->attach([$first->id, $second->id]);
        $path = self::SHARED.'/'.$workspace->id;

        $this->actingAs($first, 'web')->deleteJson($path.'/members/'.$second->id)->assertNotFound();
        $this->app['auth']->forgetGuards();
        $this->actingAs($owner, 'web')->deleteJson($path.'/membership')->assertNotFound();
        $this->deleteJson($path.'/members/'.$first->id)->assertNoContent();
        $this->getJson($path)->assertJsonCount(2, 'data.members');

        $this->app['auth']->forgetGuards();
        $this->actingAs($first, 'web')->getJson($path)->assertNotFound();
        $this->getJson(self::SHARED)->assertJsonCount(0, 'data');
        $this->getJson('/api/v1/workspaces/personal')->assertJsonPath('data.id', $firstPersonal->id);

        $this->app['auth']->forgetGuards();
        $this->actingAs($second, 'web')->deleteJson($path.'/membership')->assertNoContent();
        $this->getJson($path)->assertNotFound();
        $this->getJson(self::SHARED)->assertJsonCount(0, 'data');
        $this->getJson('/api/v1/workspaces/personal')->assertJsonPath('data.id', $secondPersonal->id);
        $this->assertDatabaseHas('workspaces', ['id' => $workspace->id, 'owner_id' => $owner->id]);
    }

    public function test_acceptance_grants_access_and_declining_leaves_it_private(): void
    {
        $owner = User::factory()->create();
        $recipient = User::factory()->create();
        $other = User::factory()->create();
        $this->actingAs($owner, 'web');
        $workspace = $this->postJson(self::SHARED, ['name' => 'Family'])->assertCreated()->json('data.id');
        $path = self::SHARED.'/'.$workspace;
        $this->postJson($path.'/invitations', ['email' => strtoupper($recipient->email)])->assertNoContent();
        $this->postJson($path.'/invitations', ['email' => $recipient->email])
            ->assertUnprocessable()->assertJsonValidationErrors('email');
        $this->postJson($path.'/invitations', ['email' => $other->email])->assertNoContent();

        $this->app['auth']->forgetGuards();
        $this->actingAs($recipient, 'web')->getJson($path)->assertNotFound();
        $id = $this->getJson(self::INVITATIONS)->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.workspace_name', 'Family')->json('data.0.id');
        $this->patchJson(self::INVITATIONS.'/'.$id, ['decision' => 'accept'])
            ->assertOk()->assertJsonPath('data.role', 'member');
        $this->getJson($path)->assertOk()->assertJsonCount(2, 'data.members')
            ->assertJsonPath('data.members.0.role', 'owner')->assertJsonPath('data.members.1.role', 'member');
        $this->getJson(self::SHARED)->assertJsonPath('data.0.id', $workspace);
        $this->getJson(self::INVITATIONS)->assertJsonCount(0, 'data');
        $this->patchJson(self::INVITATIONS.'/'.$id, ['decision' => 'accept'])->assertNotFound();
        $this->postJson($path.'/invitations', ['email' => $other->email])->assertNotFound();

        $this->app['auth']->forgetGuards();
        $this->actingAs($other, 'web')->getJson($path)->assertNotFound();
        $this->patchJson(self::INVITATIONS.'/'.$id, ['decision' => 'decline'])->assertNotFound();
        $otherInvite = $this->getJson(self::INVITATIONS)->assertJsonCount(1, 'data')->json('data.0.id');
        $this->patchJson(self::INVITATIONS.'/'.$otherInvite, ['decision' => 'decline'])->assertNoContent();
        $this->getJson(self::INVITATIONS)->assertJsonCount(0, 'data');
        $this->getJson($path)->assertNotFound();
    }

    public function test_shared_workspace_names_are_unique_per_owner_and_access_is_private(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();
        $this->getJson(self::SHARED)->assertUnauthorized();

        $this->actingAs($owner, 'web')->postJson(self::SHARED, ['name' => '   '])->assertUnprocessable();
        $id = $this->postJson(self::SHARED, ['name' => ' Family ', 'owner_id' => $other->id, 'type' => 'personal'])
            ->assertCreated()
            ->assertJsonPath('data.name', 'Family')
            ->assertJsonPath('data.type', 'shared')
            ->assertJsonPath('data.role', 'owner')
            ->json('data.id');
        $this->postJson(self::SHARED, ['name' => 'family'])->assertUnprocessable()->assertJsonValidationErrors('name');
        $this->getJson(self::SHARED.'/'.$id)->assertOk()->assertJsonPath('data.role', 'owner');
        $this->getJson(self::SHARED)->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $id);

        $this->app['auth']->forgetGuards();
        $this->actingAs($other, 'web')->getJson(self::SHARED.'/'.$id)->assertNotFound();
        $this->getJson(self::SHARED)->assertJsonCount(0, 'data');
        $this->postJson(self::SHARED, ['name' => 'Family'])->assertCreated();
        $this->assertDatabaseHas('workspaces', ['id' => $id, 'owner_id' => $owner->id]);
    }
}
