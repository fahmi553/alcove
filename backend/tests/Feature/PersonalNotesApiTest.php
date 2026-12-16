<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Note;
use App\Models\Workspace;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PersonalNotesApiTest extends TestCase
{
    use RefreshDatabase;

    private const NOTES = '/api/v1/workspaces/personal/notes';

    public function test_tags_are_reused_and_filtered_within_a_workspace(): void
    {
        $owner = User::factory()->create();
        $workspace = Workspace::createPersonalFor($owner);
        $other = Workspace::createPersonalFor(User::factory()->create());
        $foreign = $other->notes()->create(['title' => 'Travel budget', 'body' => '']);
        $foreign->syncTagNames($other, ['Travel']);
        $this->actingAs($owner, 'web');

        $budget = $this->postJson(self::NOTES, ['title' => 'Travel budget', 'tags' => ['Travel', 'travel']])
            ->assertCreated()->assertJsonCount(1, 'data.tags')->json('data');
        $tag = $budget['tags'][0]['id'];
        $checklist = $this->postJson(self::NOTES, ['title' => 'Packing list', 'tags' => ['TRAVEL']])
            ->assertCreated()->assertJsonPath('data.tags.0.id', $tag)->json('data');
        $workspace->notes()->create(['title' => 'Other budget', 'body' => '']);

        $this->getJson(self::NOTES.'?q=budget&tag='.$tag)
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $budget['id'])
            ->assertJsonCount(1, 'tags')->assertJsonPath('tags.0.name', 'Travel');
        $this->getJson(self::NOTES.'?tag='.$foreign->tags()->firstOrFail()->id)
            ->assertOk()->assertJsonCount(0, 'data');

        $this->patchJson(self::NOTES.'/'.$budget['id'], ['tags' => []])->assertOk()->assertJsonCount(0, 'data.tags');
        $this->getJson(self::NOTES.'?tag='.$tag)
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $checklist['id']);
    }

    public function test_deleting_workspace_tags_preserves_notes_and_is_scoped_to_the_owner(): void
    {
        $owner = User::factory()->create();
        $workspace = Workspace::createPersonalFor($owner);
        $other = Workspace::createPersonalFor(User::factory()->create());
        $foreign = $other->tags()->create(['name' => 'Travel', 'normalized_name' => 'travel']);
        $unused = $workspace->tags()->create(['name' => 'Unused', 'normalized_name' => 'unused']);
        $note = $workspace->notes()->create(['title' => 'Trip ideas', 'body' => 'Pack light.']);
        $trashed = $workspace->notes()->create(['title' => 'Old itinerary', 'body' => '']);
        $note->syncTagNames($workspace, ['Travel', 'Ideas']);
        $trashed->syncTagNames($workspace, ['Travel']);
        $trashed->delete();
        $travel = $workspace->tags()->where('name', 'Travel')->firstOrFail();

        $this->actingAs($owner, 'web')->getJson(self::NOTES)
            ->assertJsonPath('tags.1.notes_count', 2)
            ->assertJsonPath('tags.2.notes_count', 0);
        $this->deleteJson(self::NOTES.'/tags/'.$foreign->id)->assertNotFound();
        $this->deleteJson(self::NOTES.'/tags/'.$unused->id)->assertNoContent();
        $this->deleteJson(self::NOTES.'/tags/'.$travel->id)->assertNoContent();

        $this->assertDatabaseMissing('note_tag', ['tag_id' => $travel->id]);
        $this->assertDatabaseHas('tags', ['id' => $foreign->id]);
        $this->assertSoftDeleted($trashed);
        $this->getJson(self::NOTES.'/'.$note->id)
            ->assertJsonPath('data.body', 'Pack light.')
            ->assertJsonCount(1, 'data.tags')
            ->assertJsonPath('data.tags.0.name', 'Ideas');
    }

    public function test_trash_hides_notes_from_search_and_restores_content_and_pinning(): void
    {
        $owner = User::factory()->create();
        $workspace = Workspace::createPersonalFor($owner);
        $note = $workspace->notes()->create(['title' => 'Trip ideas', 'body' => 'Pack light.', 'pinned' => true]);
        $path = self::NOTES.'/'.$note->id;
        $other = User::factory()->create();
        Workspace::createPersonalFor($other);

        $this->actingAs($other, 'web')->deleteJson($path)->assertNotFound();
        $this->app['auth']->forgetGuards();
        $this->actingAs($owner, 'web')->deleteJson($path)->assertNoContent();
        $this->getJson(self::NOTES.'?q=trip')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson($path)->assertNotFound();
        $this->getJson(self::NOTES.'/trash')->assertJsonPath('data.0.id', $note->id);

        $this->app['auth']->forgetGuards();
        $this->actingAs($other, 'web')->postJson($path.'/restore')->assertNotFound();
        $this->app['auth']->forgetGuards();
        $this->actingAs($owner, 'web')->postJson($path.'/restore')->assertNoContent();
        $this->getJson($path)->assertJsonPath('data.body', 'Pack light.')->assertJsonPath('data.pinned', true);
    }

    public function test_expired_trash_is_hidden_and_pruned(): void
    {
        $owner = User::factory()->create();
        $workspace = Workspace::createPersonalFor($owner);
        $expired = $workspace->notes()->create(['title' => 'Expired note', 'body' => '']);
        $expired->delete();
        $this->travel(30)->days();
        $recent = $workspace->notes()->create(['title' => 'Recent note', 'body' => '']);
        $recent->delete();

        $this->actingAs($owner, 'web')->getJson(self::NOTES.'/trash')
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $recent->id);
        $this->postJson(self::NOTES.'/'.$expired->id.'/restore')->assertNotFound();
        $this->assertSame(1, (new Note)->pruneAll());
        $this->assertDatabaseMissing('notes', ['id' => $expired->id]);
        $this->assertSoftDeleted($recent);
    }

    public function test_owner_can_create_open_and_update_a_note(): void
    {
        $user = User::factory()->create();
        $workspace = Workspace::createPersonalFor($user);
        $this->actingAs($user, 'web');

        $this->postJson(self::NOTES, ['title' => '   '])->assertUnprocessable()->assertJsonValidationErrors('title');
        $note = $this->postJson(self::NOTES, ['title' => 'Trip ideas'])
            ->assertCreated()->assertJsonPath('data.body', '')->json('data.id');
        $path = self::NOTES.'/'.$note;

        $this->patchJson($path, ['body' => "Pack light.\nBring a map."])
            ->assertOk()->assertJsonPath('data.title', 'Trip ideas');
        $this->getJson($path)->assertOk()->assertJsonPath('data.body', "Pack light.\nBring a map.");
        $this->patchJson($path, ['body' => ''])->assertOk()->assertJsonPath('data.body', '');
        $this->assertDatabaseHas('notes', ['id' => $note, 'workspace_id' => $workspace->id, 'body' => '']);
    }

    public function test_list_contains_only_the_users_note_summaries_and_is_paginated(): void
    {
        $user = User::factory()->create();
        $workspace = Workspace::createPersonalFor($user);
        $other = Workspace::createPersonalFor(User::factory()->create());
        $other->notes()->create(['title' => 'Private note', 'body' => 'Private body']);

        for ($i = 1; $i <= 21; $i++) {
            $workspace->notes()->create(['title' => 'Note '.$i, 'body' => 'Body']);
        }

        $this->actingAs($user, 'web');
        $this->getJson(self::NOTES)
            ->assertOk()->assertJsonCount(20, 'data')->assertJsonPath('meta.total', 21)
            ->assertJsonPath('data.0.title', 'Note 21')->assertJsonMissingPath('data.0.body');
        $this->getJson(self::NOTES.'?page=2')
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.title', 'Note 1');
    }

    public function test_search_matches_titles_and_bodies_across_pages_and_keeps_workspace_scope(): void
    {
        $user = User::factory()->create();
        $workspace = Workspace::createPersonalFor($user);
        $workspace->notes()->create(['title' => 'Budget', 'body' => 'Save 20% for travel.']);
        $workspace->notes()->create(['title' => 'Travel checklist', 'body' => 'Pack a map.']);
        for ($i = 0; $i < 20; $i++) {
            $workspace->notes()->create(['title' => 'Other note', 'body' => '']);
        }
        Workspace::createPersonalFor(User::factory()->create())->notes()
            ->create(['title' => 'Private', 'body' => 'Travel is private.']);

        $this->actingAs($user, 'web');
        $this->getJson(self::NOTES.'?q=TRAVEL')
            ->assertOk()->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.title', 'Travel checklist')
            ->assertJsonPath('data.1.excerpt', 'Save 20% for travel.')
            ->assertJsonMissingPath('data.1.body');
        $this->getJson(self::NOTES.'?q=%25')
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.title', 'Budget');
    }

    public function test_other_users_cannot_open_or_edit_the_note(): void
    {
        $workspace = Workspace::createPersonalFor(User::factory()->create());
        $note = $workspace->notes()->create(['title' => 'Private note', 'body' => 'Private body']);
        $path = self::NOTES.'/'.$note->id;
        $this->getJson($path)->assertUnauthorized();

        $other = User::factory()->create();
        Workspace::createPersonalFor($other);
        $this->actingAs($other, 'web');
        $this->getJson($path)->assertNotFound();
        $this->patchJson($path, ['body' => 'Changed'])->assertNotFound();
        $this->patchJson($path, ['pinned' => true])->assertNotFound();
        $this->assertDatabaseHas('notes', ['id' => $note->id, 'body' => 'Private body']);
    }

    public function test_pinning_a_note_changes_its_list_position_without_changing_its_edit_time(): void
    {
        $user = User::factory()->create();
        $workspace = Workspace::createPersonalFor($user);
        $older = $workspace->notes()->create(['title' => 'Older note', 'body' => 'Keep this body']);
        $this->travel(1)->minutes();
        $newer = $workspace->notes()->create(['title' => 'Newer note', 'body' => '']);
        $this->travel(1)->minutes();
        $this->actingAs($user, 'web');

        $this->patchJson(self::NOTES.'/'.$older->id, ['pinned' => true])
            ->assertOk()->assertJsonPath('data.pinned', true)->assertJsonPath('data.body', 'Keep this body');
        $this->assertTrue($older->fresh()->updated_at->equalTo($older->updated_at));
        $this->getJson(self::NOTES)->assertJsonPath('data.0.id', $older->id);

        $this->patchJson(self::NOTES.'/'.$older->id, ['pinned' => false])
            ->assertOk()->assertJsonPath('data.pinned', false);
        $this->getJson(self::NOTES)->assertJsonPath('data.0.id', $newer->id);
    }
}
