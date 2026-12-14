<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Workspace;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use RuntimeException;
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
        $this->assertDatabaseHas('workspaces', [
            'name' => 'Personal Workspace',
            'type' => 'personal',
            'owner_id' => $user->id,
        ]);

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

    public function test_registration_rolls_back_when_workspace_creation_fails(): void
    {
        Workspace::creating(static function (): void {
            throw new RuntimeException('Workspace creation failed.');
        });

        $this->postJson('/api/v1/register', [
            'name' => 'Test User',
            'email' => 'rollback@example.test',
            'password' => 'local test passphrase',
            'password_confirmation' => 'local test passphrase',
        ])->assertStatus(500);

        $this->assertDatabaseMissing('users', ['email' => 'rollback@example.test']);
        $this->assertDatabaseCount('workspaces', 0);
        $this->assertGuest('web');
    }

    public function test_an_owner_can_have_multiple_shared_workspaces_but_only_one_personal_workspace(): void
    {
        $owner = User::factory()->create();
        Workspace::createPersonalFor($owner);

        foreach (['Family', 'Study group'] as $name) {
            Workspace::create(['name' => $name, 'type' => 'shared', 'owner_id' => $owner->id]);
        }
        $this->assertDatabaseCount('workspaces', 3);

        $this->expectException(UniqueConstraintViolationException::class);
        Workspace::createPersonalFor($owner);
    }
}
