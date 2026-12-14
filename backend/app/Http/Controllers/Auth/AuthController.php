<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class AuthController extends Controller
{
    public function login(Request $request)
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);
         if (Auth::attempt($credentials)){
            $request->session()->regenerate();
            return response()->noContent();
         }
         return response()->json(['message' => 'Invalid email or password.'], 401);
    }
}
