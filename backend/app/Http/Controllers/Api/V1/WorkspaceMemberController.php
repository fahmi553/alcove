<?php

namespace App\Http\Controllers\Api\V1;

use App\Models\Workspace;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

class WorkspaceMemberController
{
    // Only the owner may remove another workspace member.
    public function destroy(Request $request, string $workspace, string $member): Response
    {
        DB::transaction(function () use ($request, $workspace, $member) {
            $record = Workspace::ownedShared($request->user())->lockForUpdate()->findOrFail($workspace);
            abort_if($record->members()->detach($member) === 0, 404);
        });

        return response()->noContent();
    }

    // Leaving removes the caller's membership without changing ownership.
    public function leave(Request $request, string $workspace): Response
    {
        DB::transaction(function () use ($request, $workspace) {
            $user = $request->user();
            $record = Workspace::accessibleShared($user)->where('owner_id', '!=', $user->id)
                ->lockForUpdate()->findOrFail($workspace);
            abort_if($record->members()->detach($user->id) === 0, 404);
        });

        return response()->noContent();
    }
}
