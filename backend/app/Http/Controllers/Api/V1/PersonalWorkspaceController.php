<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Resources\WorkspaceResource;
use App\Models\Workspace;
use Illuminate\Http\Request;

class PersonalWorkspaceController
{
    // Return only the authenticated user's personal workspace.
    public function __invoke(Request $request): WorkspaceResource
    {
        $workspace = Workspace::query()
            ->where('owner_id', $request->user()->id)
            ->where('type', 'personal')
            ->firstOrFail();

        return new WorkspaceResource($workspace);
    }
}
