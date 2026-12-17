<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Workspace;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SharedNotesApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_members_can_read_shared_notes_and_only_change_their_own(): void
    {
        $owner = User::factory()->create();
        $author = User::factory()->create();
        $member = User::factory()->create();
        $workspace = Workspace::create(['name' => 'Family', 'type' => 'shared', 'owner_id' => $owner->id]);
        $workspace->members()->attach([$author->id, $member->id]);
        $path = "/api/v1/workspaces/shared/{$workspace->id}/notes";

        $this->actingAs($author, 'web');
        $id = $this->postJson($path, ['title' => 'Trip plans', 'tags' => ['Travel']])
            ->assertCreated()->assertJsonPath('data.can_edit', true)->json('data.id');
        $this->patchJson("$path/$id", ['body' => 'Book tickets'])->assertOk();
        $this->deleteJson("$path/$id")->assertNoContent();
        $this->postJson("$path/$id/restore")->assertNoContent();

        $this->app['auth']->forgetGuards();
        $this->actingAs($member, 'web');
        $this->getJson($path)->assertOk()->assertJsonPath('data.0.id', $id)
            ->assertJsonPath('data.0.can_edit', false);
        $this->getJson("$path/$id")->assertOk()->assertJsonPath('data.body', 'Book tickets');
        $this->patchJson("$path/$id", ['pinned' => true])->assertForbidden();
        $this->deleteJson("$path/$id")->assertForbidden();

        $other = Workspace::create(['name' => 'Friends', 'type' => 'shared', 'owner_id' => $member->id]);
        $otherPath = "/api/v1/workspaces/shared/{$other->id}/notes";
        $this->getJson($otherPath)->assertOk()->assertJsonCount(0, 'data')->assertJsonCount(0, 'tags');
        $this->getJson("$otherPath/$id")->assertNotFound();
        $this->patchJson("$otherPath/$id", ['title' => 'Wrong workspace'])->assertNotFound();
        $workspace->members()->detach($member);
        $this->getJson($path)->assertNotFound();
        $this->getJson("$path/$id")->assertNotFound();
        $this->postJson($path, ['title' => 'Outsider note'])->assertNotFound();

        $this->app['auth']->forgetGuards();
        $this->actingAs($owner, 'web');
        $this->getJson("$path/$id")->assertOk()->assertJsonPath('data.can_trash', true);
        $this->patchJson("$path/$id", ['title' => 'Owner edit'])->assertForbidden();
        $this->deleteJson("$path/$id")->assertNoContent();

        $this->app['auth']->forgetGuards();
        $this->actingAs($author, 'web');
        $this->getJson("$path/trash")->assertOk()->assertJsonCount(0, 'data');
        $this->postJson("$path/$id/restore")->assertNotFound();

        $this->app['auth']->forgetGuards();
        $this->actingAs($owner, 'web');
        $this->getJson("$path/trash")->assertOk()->assertJsonPath('data.0.id', $id);
        $this->postJson("$path/$id/restore")->assertNoContent();
        $this->getJson("$path/$id")->assertOk();
    }
}
