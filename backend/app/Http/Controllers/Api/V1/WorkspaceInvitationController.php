<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Resources\WorkspaceResource;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceInvitation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class WorkspaceInvitationController
{
    // Only the invited account can see its pending invitations.
    public function index(Request $request): JsonResponse
    {
        $invitations = WorkspaceInvitation::query()->where('user_id', $request->user()->id)
            ->where('status', 'pending')->with('workspace:id,name')->orderByDesc('id')->get();

        return response()->json(['data' => $invitations->map(fn (WorkspaceInvitation $invitation) => [
            'id' => $invitation->id,
            'workspace_name' => $invitation->workspace->name,
        ])]);
    }

    // Owners can invite existing accounts into their own shared workspace.
    public function store(Request $request, string $workspace): Response
    {
        $attributes = $request->validate(['email' => ['required', 'email', 'max:255']]);
        DB::transaction(function () use ($request, $workspace, $attributes) {
            $record = Workspace::ownedShared($request->user())->lockForUpdate()->findOrFail($workspace);
            $recipient = User::query()->whereRaw('lower(email) = lower(?)', [$attributes['email']])->first();
            if (!$recipient || $recipient->id === $record->owner_id || $record->members()->whereKey($recipient->id)->exists()) {
                throw ValidationException::withMessages(['email' => 'This account cannot be invited to the workspace.']);
            }

            if ($record->invitations()->where('user_id', $recipient->id)->where('status', 'pending')->exists()) {
                throw ValidationException::withMessages(['email' => 'This account already has a pending invitation.']);
            }

            $record->invitations()->create(['user_id' => $recipient->id]);
        });

        return response()->noContent();
    }

    // Accepting links the account to the workspace in the same transaction.
    public function respond(Request $request, string $invitation): WorkspaceResource|Response
    {
        $attributes = $request->validate(['decision' => ['required', 'in:accept,decline']]);
        $recipient = $request->user();
        $pending = WorkspaceInvitation::query()->where('user_id', $recipient->id)->where('status', 'pending');
        $workspaceId = (clone $pending)->findOrFail($invitation)->workspace_id;
        $accepted = $attributes['decision'] === 'accept';

        $workspace = DB::transaction(function () use ($pending, $workspaceId, $invitation, $recipient, $accepted) {
            $workspace = Workspace::query()->where('type', 'shared')->lockForUpdate()->findOrFail($workspaceId);
            $record = $pending->lockForUpdate()->findOrFail($invitation);
            if ($accepted) {
                $workspace->members()->attach($recipient->id);
            }
            $record->update(['status' => $accepted ? 'accepted' : 'declined']);

            return $workspace;
        });

        return $accepted ? new WorkspaceResource($workspace) : response()->noContent();
    }
}
