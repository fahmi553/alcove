<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Resources\WorkspaceResource;
use App\Models\Workspace;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\ValidationException;

class WorkspaceController
{
    // Return only the authenticated user's personal workspace.
    public function personal(Request $request): WorkspaceResource
    {
        return new WorkspaceResource(Workspace::personalFor($request->user()));
    }

    public function shared(Request $request): AnonymousResourceCollection
    {
        return WorkspaceResource::collection(Workspace::accessibleShared($request->user())->orderBy('name')->orderBy('id')->get());
    }

    public function showShared(Request $request, string $workspace): WorkspaceResource
    {
        return new WorkspaceResource(Workspace::accessibleShared($request->user())
            ->with(['owner:id,name', 'members:id,name'])->findOrFail($workspace));
    }

    // The authenticated creator owns the workspace.
    public function storeShared(Request $request): WorkspaceResource
    {
        $attributes = $request->validate(['name' => ['required', 'string', 'max:255']]);

        try {
            $workspace = Workspace::create([
                'name' => $attributes['name'],
                'type' => 'shared',
                'owner_id' => $request->user()->id,
            ]);
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['name' => 'You already have a shared workspace with this name.']);
        }

        return new WorkspaceResource($workspace);
    }
}
