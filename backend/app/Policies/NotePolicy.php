<?php

namespace App\Policies;

use App\Models\Note;
use App\Models\User;
use App\Models\Workspace;

class NotePolicy
{
    // Only the author can edit a shared note.
    public function update(User $user, Note $note, Workspace $workspace): bool
    {
        return $workspace->type === 'personal'
            ? $workspace->owner_id === $user->id
            : $note->author_id === $user->id;
    }

    // Workspace owners can moderate other members' notes.
    public function delete(User $user, Note $note, Workspace $workspace): bool
    {
        return $workspace->owner_id === $user->id || $this->update($user, $note, $workspace);
    }
}
