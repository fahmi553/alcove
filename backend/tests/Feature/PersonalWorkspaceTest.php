<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Workspace;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PersonalWorkspaceTest extends TestCase
{
    use RefreshDatabase;

    public function test_signed_out_users_cannot_read_a_personal_workspace(): void
    {
        $this->getJson('/api/v1/workspaces/personal')->assertUnauthorized();
    }

    public function test_it_returns_only_the_signed_in_users_workspace(): void
    {
        $otherWorkspace = Workspace::createPersonalFor(User::factory()->create());
        $user = User::factory()->create();
        $workspace = Workspace::createPersonalFor($user);
        $this->actingAs($user, 'web');

        $this->getJson('/api/v1/workspaces/personal?owner_id='.$otherWorkspace->owner_id)
            ->assertOk()
            ->assertExactJson(['data' => [
                'id' => $workspace->id,
                'name' => 'Personal Workspace',
                'type' => 'personal',
            ]]);
    }

    public function test_accounts_without_a_personal_workspace_receive_not_found(): void
    {
        Workspace::createPersonalFor(User::factory()->create());
        $this->actingAs(User::factory()->create(), 'web');

        $this->getJson('/api/v1/workspaces/personal')->assertNotFound();
    }
}
