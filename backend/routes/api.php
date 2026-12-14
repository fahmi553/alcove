<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Auth\AuthController;
use App\Http\Controllers\Api\V1\PersonalWorkspaceController;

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
Route::get('/v1/workspaces/personal', PersonalWorkspaceController::class)
    ->middleware('auth:sanctum');
