<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Resources\WorkspaceResource;
use App\Models\Workspace;
use Illuminate\Http\Request;

class WorkspaceController
{
    // Return only the authenticated user's personal workspace.
    public function personal(Request $request): WorkspaceResource
    {
        return new WorkspaceResource(Workspace::personalFor($request->user()));
    }
}
