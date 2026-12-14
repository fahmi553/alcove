<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthRateLimitTest extends TestCase
{
    use RefreshDatabase;

    public function test_failed_logins_are_limited_by_email_across_ips(): void
    {
        $credentials = ['email' => 'missing@example.test', 'password' => 'test-only password'];

        for ($attempt = 0; $attempt < 5; $attempt++) {
            $this->postJson('/api/v1/login', $credentials)->assertUnauthorized();
        }

        $this->withServerVariables(['REMOTE_ADDR' => '192.0.2.10'])
            ->postJson('/api/v1/login', $credentials)
            ->assertStatus(429)
            ->assertHeader('Retry-After');
    }

    public function test_login_requests_are_limited_by_ip(): void
    {
        for ($attempt = 0; $attempt < 30; $attempt++) {
            $this->postJson('/api/v1/login')->assertUnprocessable();
        }

        $this->postJson('/api/v1/login')->assertStatus(429)->assertHeader('Retry-After');
    }

    public function test_registration_requests_are_limited_by_ip(): void
    {
        for ($attempt = 0; $attempt < 5; $attempt++) {
            $this->postJson('/api/v1/register')->assertUnprocessable();
        }

        $this->postJson('/api/v1/register')->assertStatus(429)->assertHeader('Retry-After');
    }
}
