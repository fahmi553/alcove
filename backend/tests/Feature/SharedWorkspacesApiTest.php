<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SharedWorkspacesApiTest extends TestCase
{
    use RefreshDatabase;

    private const SHARED = '/api/v1/workspaces/shared';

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
