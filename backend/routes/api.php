<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Auth\AuthController;
use App\Http\Controllers\Api\V1\WorkspaceController;
use App\Http\Controllers\Api\V1\WorkspaceInvitationController;
use App\Http\Controllers\Api\V1\WorkspaceMemberController;
use App\Http\Controllers\Api\V1\NoteController;
use App\Http\Controllers\Api\V1\TaskController;
use App\Http\Controllers\Api\V1\TaskStepController;

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');

Route::get('/v1/health', function () {
    return response()->json([
        'application' => 'Alcove',
        'status' => 'online',
        'message' => 'Alcove API is running',
    ]);
});
Route::post('/v1/login', [AuthController::class, 'login'])->middleware('throttle:login');
Route::post('/v1/register', [AuthController::class, 'register'])->middleware('throttle:register');
Route::post('/v1/logout', [AuthController::class, 'logout'])
    ->middleware('auth:sanctum');
Route::get('/v1/workspaces/personal', [WorkspaceController::class, 'personal'])
    ->middleware('auth:sanctum');
Route::prefix('/v1/workspaces/shared')->middleware('auth:sanctum')->group(function () {
    Route::get('/', [WorkspaceController::class, 'shared']);
    Route::post('/', [WorkspaceController::class, 'storeShared']);
    Route::get('/{workspace}', [WorkspaceController::class, 'showShared'])->whereNumber('workspace');
    Route::post('/{workspace}/invitations', [WorkspaceInvitationController::class, 'store'])->whereNumber('workspace');
    Route::delete('/{workspace}/members/{member}', [WorkspaceMemberController::class, 'destroy'])->whereNumber(['workspace', 'member']);
    Route::delete('/{workspace}/membership', [WorkspaceMemberController::class, 'leave'])->whereNumber('workspace');
});
Route::prefix('/v1/workspace-invitations')->middleware('auth:sanctum')->group(function () {
    Route::get('/', [WorkspaceInvitationController::class, 'index']);
    Route::patch('/{invitation}', [WorkspaceInvitationController::class, 'respond'])->whereNumber('invitation');
});
Route::prefix('/v1/workspaces/personal/tasks')->middleware('auth:sanctum')->group(function () {
    Route::get('/', [TaskController::class, 'index']);
    Route::get('/completed-history', [TaskController::class, 'completedHistory']);
    Route::post('/', [TaskController::class, 'store']);
    Route::patch('/{task}', [TaskController::class, 'update'])->whereNumber('task');
    Route::delete('/{task}', [TaskController::class, 'destroy'])->whereNumber('task');
    Route::post('/{task}/steps', [TaskStepController::class, 'store'])->whereNumber('task');
    Route::patch('/{task}/steps/{step}', [TaskStepController::class, 'update'])->whereNumber(['task', 'step']);
});
Route::delete('/v1/workspaces/personal/notes/tags/{tag}', [NoteController::class, 'destroyTag'])
    ->middleware('auth:sanctum')->whereNumber('tag');

// Both workspace types use the same note actions and workspace-scoped lookups.
foreach (['personal', 'shared/{notesWorkspace}'] as $workspacePath) {
    Route::prefix("/v1/workspaces/{$workspacePath}/notes")->where(['notesWorkspace' => '[0-9]+'])
        ->middleware('auth:sanctum')->group(function () {
        Route::get('/', [NoteController::class, 'index']);
        Route::post('/', [NoteController::class, 'store']);
        Route::get('/trash', [NoteController::class, 'trash']);
        Route::get('/{note}', [NoteController::class, 'show'])->whereNumber('note');
        Route::patch('/{note}', [NoteController::class, 'update'])->whereNumber('note');
        Route::delete('/{note}', [NoteController::class, 'destroy'])->whereNumber('note');
        Route::post('/{note}/restore', [NoteController::class, 'restore'])->whereNumber('note');
    });
}
