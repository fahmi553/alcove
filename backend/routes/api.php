<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');

Route::get('/health', function () {
    return response()->json([
        'application' => 'Alcove',
        'status' => 'online',
        'message' => 'Alcove API is running',
    ]);
});
