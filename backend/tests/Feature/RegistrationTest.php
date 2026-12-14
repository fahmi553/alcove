<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class RegistrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_registration_signs_in_the_new_user(): void
    {
        config(['sanctum.stateful' => ['localhost:4200']]);
        $headers = ['Origin' => 'http://localhost:4200'];
        $password = 'local test passphrase';

        $response = $this->postJson('/api/v1/register', [
            'name' => 'Test User',
            'email' => 'register@example.test',
            'password' => $password,
            'password_confirmation' => $password,
        ], $headers)->assertNoContent();

        $user = User::where('email', 'register@example.test')->firstOrFail();
        $this->assertTrue(Hash::check($password, $user->password));

        // Resolve the user from the cookie on a subsequent request.
        $cookieName = config('session.cookie');
        $cookie = $response->getCookie($cookieName, false);
        $this->assertNotNull($cookie);
        $this->app['auth']->forgetGuards();

        $this->withCredentials()
            ->withUnencryptedCookie($cookieName, $cookie->getValue())
            ->getJson('/api/user', $headers)
            ->assertOk()
            ->assertJsonPath('id', $user->id);
    }

    public function test_registration_rejects_a_taken_email_and_short_password(): void
    {
        User::factory()->create(['email' => 'taken@example.test']);

        $this->postJson('/api/v1/register', [
            'name' => 'Test User',
            'email' => 'taken@example.test',
            'password' => 'too short',
            'password_confirmation' => 'too short',
        ])->assertUnprocessable()->assertJsonValidationErrors(['email', 'password']);
    }
}
