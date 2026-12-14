<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\RegisterRequest;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    // Create the account and establish its browser session.
    public function register(RegisterRequest $request)
    {
        // Save the account and its workspace together before signing in.
        $user = DB::transaction(function () use ($request): User {
            $user = User::create($request->validated());
            Workspace::createPersonalFor($user);

            return $user;
        });

        Auth::guard('web')->login($user);
        $request->session()->regenerate();

        return response()->noContent();
    }

    // Sign in with a per-email limit on failed attempts.
    public function login(Request $request)
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);
        $key = 'login-failures:'.hash('sha256', Str::lower($credentials['email']));

        if (RateLimiter::tooManyAttempts($key, 5)) {
            return response()->json(
                ['message' => 'Too Many Attempts.'],
                429,
                ['Retry-After' => RateLimiter::availableIn($key)],
            );
        }

        if (Auth::attempt($credentials)) {
            RateLimiter::clear($key);
            $request->session()->regenerate();

            return response()->noContent();
        }

        RateLimiter::hit($key, 60);

        return response()->json(['message' => 'Invalid email or password.'], 401);
    }

    // End the browser session and refresh its CSRF token.
    public function logout(Request $request)
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->noContent();
    }
}
