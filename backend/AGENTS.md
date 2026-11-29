
# Alcove - Backend Development Guidelines

## Scope

These instructions apply to the Laravel backend.

Follow the shared project requirements in the root AGENTS.md.

Preserve applicable Laravel Boost and framework-specific
development guidelines.

## Technology Stack

- Laravel
- PHP
- PostgreSQL
- Eloquent ORM
- Laravel Sanctum
- Laravel Middleware
- Laravel Policies
- Laravel Form Requests
- Laravel API Resources

Use the versions installed in composer.json and composer.lock.

## Architecture

Use a modular monolith architecture.

Follow Laravel's established conventions.

Separate HTTP handling, business logic, persistence,
validation, and authorization appropriately.

Avoid unnecessary architectural layers.

Do not introduce a repository pattern unless there is a
specific requirement that Eloquent cannot satisfy cleanly.

## Folder Architecture

app/
  Actions/
  Enums/
  Events/
  Exceptions/
  Http/
    Controllers/
      Api/
        V1/
    Middleware/
    Requests/
    Resources/
  Jobs/
  Listeners/
  Models/
  Notifications/
  Policies/
  Providers/
  Services/
  Support/

Create directories and classes only when needed.

## Controllers

- Keep controllers focused and lightweight.
- Use controllers to coordinate HTTP requests and responses.
- Delegate complex business logic to services or actions.
- Use Form Requests for non-trivial validation.
- Use Policies for authorization.
- Use API Resources for structured responses.
- Use appropriate HTTP status codes.
- Avoid duplicating business logic across controllers.

## Services and Actions

Use services for cohesive business operations involving
multiple related responsibilities.

Use actions for focused business operations.

Examples:

- CreateWorkspace
- InviteWorkspaceMember
- AcceptWorkspaceInvitation
- TransferWorkspaceOwnership
- EnableWorkspaceModule

Rules:

- Keep business operations focused.
- Avoid unnecessary service classes for trivial operations.
- Use database transactions for multi-step operations.
- Keep HTTP-specific concerns out of domain logic.
- Make business operations testable.

## Eloquent Models

- Define relationships explicitly.
- Use appropriate casts.
- Protect against mass assignment.
- Use query scopes for reusable query constraints.
- Avoid unnecessary model complexity.
- Avoid N+1 queries.
- Eager-load relationships when appropriate.
- Avoid returning sensitive model attributes.
- Use model events carefully.
- Do not hide critical authorization logic in model events.

## Database

Use PostgreSQL.

- Create schema changes through migrations.
- Use meaningful table and column names.
- Define appropriate foreign keys.
- Define indexes for common query patterns.
- Use database constraints to protect data integrity.
- Use unique constraints where required.
- Define deletion behavior explicitly.
- Use transactions for operations requiring atomicity.
- Avoid storing relational data in JSON unnecessarily.
- Use JSON columns only when flexible structures are justified.
- Do not modify previously deployed migrations without approval.
- Do not run destructive database commands without approval.

## Workspace Data Model

Planned core entities include:

- users
- workspaces
- workspace_members
- workspace_invitations
- workspace_modules

Additional entities should be introduced as features
are implemented.

Workspace-specific resources must include a workspace
relationship.

Examples:

- notes
- tasks
- bookmarks
- calendar_events
- files
- checklists
- discussions

Use workspace_id or an equivalent explicit relationship
to establish ownership and isolation.

## Workspace Membership

Membership must be scoped to individual workspaces.

- A user can belong to multiple workspaces.
- A user can have different roles in different workspaces.
- Prevent duplicate workspace memberships.
- Enforce workspace ownership rules.
- Validate invitation status and expiration.
- Prevent unauthorized role escalation.
- Prevent unauthorized ownership transfers.
- Handle member removal consistently.
- Preserve workspace integrity when a member leaves.

Use database constraints where appropriate.

## Authorization

Use Laravel Policies and middleware.

Workspace roles:

- Owner
- Administrator
- Member
- Viewer

Rules:

- Authenticate protected requests.
- Verify workspace membership.
- Verify permission for the requested action.
- Verify that the resource belongs to the requested workspace.
- Do not trust role or permission values supplied by clients.
- Do not rely on frontend route guards.
- Do not assume that knowing a resource ID grants access.
- Prevent cross-workspace resource access.
- Prevent unauthorized privilege escalation.
- Use scoped route model binding where appropriate.
- Apply authorization consistently to nested resources.

A resource lookup must not expose data from another workspace.

Return 403 or 404 responses according to the application's
security and resource visibility conventions.

## Personal Workspaces

- Every user should receive a private personal workspace.
- Personal workspace creation must be handled consistently.
- Personal workspace content is accessible only to its owner.
- Shared workspace membership must not grant access to
  another user's personal workspace.
- Personal and shared workspace rules must be enforced
  on the backend.

## Modular Workspace System

- Maintain a registry of supported modules.
- Track enabled modules per workspace.
- Validate whether a module is enabled before permitting
  module-specific operations.
- Enforce permissions independently of module visibility.
- Disabling a module must not silently delete its data.
- Destructive module removal requires explicit confirmation.

## API Architecture

Laravel is responsible for backend API routing.

Business API endpoints must use:

    /api/v1

Use routes/api.php for application APIs.

Preserve routes/web.php for necessary backend infrastructure.

Do not implement Angular page routes in Laravel.

Use RESTful conventions where practical.

Examples:

    GET    /api/v1/workspaces
    POST   /api/v1/workspaces
    GET    /api/v1/workspaces/{workspace}
    PATCH  /api/v1/workspaces/{workspace}
    DELETE /api/v1/workspaces/{workspace}

Nested resource examples:

    GET  /api/v1/workspaces/{workspace}/notes
    POST /api/v1/workspaces/{workspace}/notes

    GET  /api/v1/workspaces/{workspace}/members
    POST /api/v1/workspaces/{workspace}/invitations

Use named routes and resource controllers where appropriate.

## API Responses

Use consistent JSON responses.

Prefer Laravel API Resources for resource representations.

Example successful resource response:

    {
      "data": {
        "id": 1,
        "name": "Family Workspace"
      }
    }

Example validation response:

    {
      "message": "The given data was invalid.",
      "errors": {
        "name": [
          "The name field is required."
        ]
      }
    }

Preserve Laravel's standard validation error structure.

Use Laravel's resource pagination conventions for paginated
collections.

Do not return sensitive database fields unnecessarily.

## HTTP Status Codes

Use appropriate HTTP status codes:

- 200: Successful request
- 201: Resource created
- 204: Successful request without response body
- 400: Invalid request
- 401: Unauthenticated
- 403: Unauthorized operation
- 404: Resource not found
- 409: Resource or state conflict
- 419: CSRF or session-related failure where applicable
- 422: Validation failure
- 429: Too many requests
- 500: Unexpected server error

Do not return HTTP 200 for failed operations merely to
simplify frontend handling.

## Authentication

Use Laravel Sanctum cookie-based SPA authentication.

- Enable stateful API authentication.
- Use the session-based authentication guard appropriately.
- Preserve CSRF protection.
- Regenerate sessions after successful authentication.
- Invalidate sessions on logout.
- Regenerate CSRF tokens when appropriate.
- Hash passwords using Laravel's hashing facilities.
- Apply rate limiting to sensitive authentication endpoints.
- Use Laravel's password reset mechanisms when implemented.
- Do not expose authentication secrets.
- Do not introduce JWT authentication without approval.

## Validation

- Use Form Request classes for non-trivial requests.
- Validate all untrusted input.
- Validate resource relationships.
- Validate workspace-specific uniqueness where required.
- Use enums for fixed domain values where appropriate.
- Use validated input instead of unrestricted request data.
- Keep validation error messages consistent.
- Do not rely on frontend validation.

Validation and authorization are separate responsibilities.

## File Management

When file functionality is implemented:

- Use Laravel's filesystem abstraction.
- Validate file types and sizes.
- Use safe generated storage filenames.
- Keep private workspace files private.
- Verify authorization before file downloads.
- Do not expose private files through unrestricted public URLs.
- Prevent path traversal.
- Do not trust client-provided filenames or MIME types alone.
- Apply storage quotas when required.

## Notifications and Events

- Use Laravel notifications for user-facing notifications.
- Use events and listeners when decoupling is beneficial.
- Dispatch events after successful transactions when required.
- Do not introduce unnecessary event-driven complexity.
- Scope notifications to authorized recipients.
- Avoid exposing private workspace information.
- Use queued jobs when operations justify background processing.

## Error Handling

- Use Laravel's exception handling mechanisms.
- Return appropriate JSON errors for API requests.
- Do not expose stack traces in production.
- Do not expose database credentials or internal configuration.
- Avoid catching exceptions without handling them meaningfully.
- Log relevant operational context without sensitive data.

## Security

- Use Laravel's built-in security mechanisms.
- Protect against SQL injection.
- Protect against mass assignment.
- Protect against CSRF.
- Prevent insecure direct object references.
- Apply rate limiting where appropriate.
- Validate external URLs before fetching metadata.
- Protect external URL fetching against SSRF.
- Treat user-generated content as untrusted.
- Prevent stored XSS when handling rich-text content.
- Never disable security controls merely to make requests work.

## Performance

- Avoid N+1 database queries.
- Paginate large collections.
- Select only necessary data where appropriate.
- Use database indexes based on actual query patterns.
- Avoid loading unnecessary relationships.
- Cache data only when justified.
- Include workspace and authorization context in cache keys
  when relevant.
- Do not introduce Redis or other infrastructure prematurely.

## Testing

Use the existing Laravel testing framework.

Write feature and unit tests where appropriate.

Prioritize feature tests for:

- Authentication
- Registration
- Workspace creation
- Personal workspace privacy
- Workspace membership
- Invitations
- Role permissions
- Workspace ownership
- Module enablement
- Resource CRUD operations
- Validation failures
- Unauthorized access
- Cross-workspace access attempts

Security tests must include negative cases.

Examples:

- Non-members cannot access workspace resources.
- Viewers cannot modify protected resources.
- Members cannot promote themselves.
- Users cannot access another user's personal workspace.
- Resources cannot be retrieved using an unrelated workspace ID.
- Disabled modules cannot be accessed through direct API calls.

Use an isolated testing database.

Never run destructive tests against the development
or production database.

## Development Commands

Run from the repository root.

Inspect Laravel version:

    docker compose exec backend php artisan --version

Run migrations:

    docker compose exec backend php artisan migrate

Inspect migration status:

    docker compose exec backend php artisan migrate:status

Inspect routes:

    docker compose exec backend php artisan route:list

Run tests:

    docker compose exec backend php artisan test

Run specific tests:

    docker compose exec backend php artisan test --filter=TestName

Clear application caches:

    docker compose exec backend php artisan optimize:clear

Format PHP code using Laravel Pint when installed:

    docker compose exec backend vendor/bin/pint --dirty

Never run migrate:fresh, db:wipe, or other destructive
commands without explicit user approval.

## Completion Requirements

Before completing backend changes:

- Verify relevant routes.
- Verify database migrations when applicable.
- Run relevant tests.
- Verify request validation.
- Verify authentication.
- Verify authorization.
- Verify workspace data isolation.
- Review potential security issues.
- Report known limitations and unverified behavior.
