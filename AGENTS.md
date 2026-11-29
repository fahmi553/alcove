
# Alcove - Project Development Guidelines

## Project Overview

Alcove is a modular personal and collaborative digital workspace
designed for individuals, families, friends, study groups, and
small communities.

The platform provides a centralized environment for organizing
information, managing activities, sharing resources, and
collaborating with others.

Tagline: Make space for what matters.

## Product Philosophy

- Privacy by design.
- Simplicity without sacrificing functionality.
- Modular and customizable workspaces.
- Personal and collaborative productivity.
- Interconnected information and resources.
- Consistent and intuitive user experience.
- Maintainability and scalability.

Alcove is not intended to be a direct clone of Notion, Discord,
Trello, or other productivity platforms.

## Target Users

- Individuals
- Families
- Groups of friends
- Students and study groups
- Small project teams
- Small communities

## Core Workspace Concepts

- Every user has a private personal workspace.
- Users can create and join multiple shared workspaces.
- Each workspace has independent content, members, permissions,
  settings, and enabled modules.
- Workspace owners can enable or disable available modules.
- Users can switch between workspaces without signing out.
- Personal workspace content must remain private.
- Shared workspace content is accessible only to authorized members.
- Workspace templates provide suggested default modules without
  restricting future customization.

## Workspace Roles

- Owner
- Administrator
- Member
- Viewer

Permissions must be scoped to individual workspaces.

A user may have different roles in different workspaces.

Workspace ownership and application-wide administration are
separate concepts.

## Planned Modules

### Core Modules

- Dashboard
- Notes
- Tasks
- Checklists
- Bookmarks
- Calendar
- File Library
- Workspace Management
- Member Management
- Notifications
- Activity History
- Global Search
- Settings

### Future Modules

- Habit Tracking
- Goal Tracking
- Expense Management
- Expense Splitting
- Polls and Voting
- Discussions
- Event Planning
- Announcements
- Workflow Automation
- Third-party Integrations

Do not implement future modules unless explicitly requested.

## Technology Stack

### Frontend

- Angular
- TypeScript
- PrimeNG
- PrimeIcons
- Tailwind CSS v4
- RxJS
- NgRx
- Angular Signals

### Backend

- Laravel
- PHP
- Laravel Sanctum
- Eloquent ORM
- PostgreSQL

### Infrastructure

- Docker
- Docker Compose
- Git
- GitHub

Additional infrastructure such as Redis, Laravel Reverb,
object storage, and external search engines must only be
introduced when justified by actual requirements.

## Repository Structure

- frontend/: Angular application
- backend/: Laravel application
- compose.yaml: Docker Compose configuration
- AGENTS.md: Shared project instructions

Maintain a single Git repository for the entire project.

## System Architecture

Use a decoupled frontend and backend architecture.

The frontend and backend are independently maintained
applications within the same repository.

Use a multi-tenant modular monolith architecture with
workspace-level data isolation.

Use a shared PostgreSQL database unless a different
architecture is explicitly approved.

Do not introduce microservices prematurely.

## Routing Architecture

- Angular is the sole frontend page router.
- Laravel handles backend API routing.
- Business API endpoints must use the /api/v1 prefix.
- Angular handles page navigation and layouts.
- Laravel returns JSON responses for application APIs.
- Do not duplicate Angular page routes in Laravel.
- Do not use Blade, Livewire, or Inertia for the main application UI.
- Preserve Laravel routes required by Sanctum and other
  backend infrastructure.
- Use relative API URLs in Angular.
- Forward API and Sanctum requests through the development proxy.
- Never hardcode backend hostnames in frontend business logic.

## Authentication

Use Laravel Sanctum cookie-based SPA authentication.

- Use secure session-based authentication.
- Implement CSRF protection.
- Do not store authentication tokens in localStorage.
- Do not expose session identifiers to frontend JavaScript.
- Angular route guards are for navigation control.
- Laravel must independently enforce authentication
  and authorization.

## Workspace Security

Workspace data isolation is a critical requirement.

- Every workspace-specific resource must belong to a workspace.
- Validate workspace membership for every protected operation.
- Enforce workspace-scoped permissions on the backend.
- Never trust workspace identifiers supplied by the frontend.
- Never rely solely on frontend permission checks.
- Prevent unauthorized cross-workspace access.
- Prevent insecure direct object references.
- Validate ownership before modifying or deleting resources.
- Scope searches, exports, files, and notifications appropriately.
- Do not expose private workspace information to unauthorized users.
- Include negative authorization tests for protected functionality.

## Development Environment

Use Docker Compose for local development.

Services:

- frontend: Angular development server
- backend: Laravel development server
- database: PostgreSQL

Local addresses:

- Frontend: http://localhost:4200
- Backend: http://localhost:8001
- Internal backend: http://backend:8000
- Internal database: database:5432

Start the development environment:

    docker compose up -d

Stop the development environment:

    docker compose down

Execute backend commands:

    docker compose exec backend php artisan

Execute frontend commands:

    docker compose exec frontend npm

Prefer container-based commands for application development.

Do not delete Docker volumes or reset databases without
explicit user approval.

## Development Principles

- Inspect existing code before making changes.
- Follow the installed framework versions and conventions.
- Prefer simple, maintainable solutions.
- Follow separation of concerns.
- Avoid unnecessary abstraction.
- Avoid duplicated business logic.
- Avoid premature optimization.
- Avoid unnecessary dependencies.
- Do not use deprecated APIs when supported alternatives exist.
- Preserve backward compatibility where practical.
- Do not modify unrelated functionality.
- Do not silently change architectural decisions.
- Ask for clarification when requirements are ambiguous
  and materially affect implementation.

## Implementation Workflow

1. Understand the requested requirement.
2. Inspect relevant existing files.
3. Identify affected frontend and backend components.
4. Implement the smallest complete solution.
5. Add or update relevant tests.
6. Run appropriate verification commands.
7. Review security and workspace isolation.
8. Summarize changes, test results, and remaining issues.

Do not claim that tests passed unless they were actually executed.

## Development Priorities

Implement features in approximately this order:

1. Application foundation
2. Authentication and user accounts
3. Workspace management
4. Workspace membership and invitations
5. Roles and permissions
6. Application layouts and workspace switching
7. Modular workspace system
8. Dashboard
9. Notes
10. Tasks and checklists
11. Bookmarks
12. Calendar
13. Notifications and activity history
14. Additional modules

Do not implement unrelated future features automatically.

## Testing Requirements

- Write tests for new business functionality.
- Test successful and unsuccessful operations.
- Test authentication and authorization.
- Test workspace-level data isolation.
- Test invalid inputs and relevant edge cases.
- Update affected tests when behavior changes.
- Do not remove failing tests merely to make a build pass.
- Report tests that could not be executed.

## Security Requirements

- Never commit secrets or credentials.
- Never commit environment files containing sensitive values.
- Never log passwords, tokens, or sensitive personal data.
- Validate and sanitize untrusted input appropriately.
- Follow least-privilege access principles.
- Use secure defaults.
- Do not disable security mechanisms to resolve errors.
- Do not introduce destructive operations without confirmation.

## Dependency Management

- Inspect existing dependency versions before installing packages.
- Maintain compatibility between framework dependencies.
- Do not use --force or --legacy-peer-deps to hide conflicts.
- Do not upgrade major dependencies without approval.
- Preserve and update dependency lockfiles appropriately.
- Explain why new dependencies are necessary.

## Git Workflow

Use Conventional Commits.

Examples:

- feat: add workspace creation
- fix: prevent unauthorized workspace access
- refactor: simplify authentication service
- test: add workspace authorization tests
- docs: update development instructions
- chore: configure development environment

Do not commit, push, merge, or create branches unless
explicitly requested.

Do not revert existing user changes without permission.

## Documentation

- Document important architectural decisions.
- Update relevant documentation when behavior changes.
- Keep instructions consistent with the actual implementation.
- Clearly distinguish implemented features from planned features.

## Completion Requirements

After completing a task, summarize:

- What was implemented.
- Important files changed.
- Architectural decisions made.
- Tests and verification performed.
- Known limitations or remaining issues.

Do not claim completion if required functionality remains broken.
