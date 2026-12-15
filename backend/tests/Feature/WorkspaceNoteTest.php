<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Workspace;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class WorkspaceNoteTest extends TestCase
{
    use RefreshDatabase;

    public function test_notes_are_stored_under_their_own_workspace(): void
    {
        $workspace = Workspace::createPersonalFor(User::factory()->create());
        $otherWorkspace = Workspace::createPersonalFor(User::factory()->create());
        $note = $workspace->notes()->create([
            'title' => 'Trip ideas',
            'body' => "Pack light.\nBring a map.",
        ]);

        $this->assertTrue($note->workspace->is($workspace));
        $this->assertSame("Pack light.\nBring a map.", $workspace->notes()->sole()->body);
        $this->assertFalse($otherWorkspace->notes()->exists());
    }
}
