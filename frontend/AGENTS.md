
# Alcove - Frontend Development Guidelines

## Scope

These instructions apply to the Angular frontend.

Follow the shared project requirements in the root AGENTS.md.

## Technology Stack

- Angular
- TypeScript
- PrimeNG
- PrimeIcons
- Tailwind CSS v4
- tailwindcss-primeui
- RxJS
- NgRx Store
- NgRx Effects
- NgRx Entity
- NgRx Signals
- NgRx Router Store
- Angular Signals

Use APIs compatible with the installed dependency versions.

## Angular Best Practices

- Use standalone components.
- Use strict TypeScript typing.
- Prefer the inject() function for dependency injection.
- Use modern Angular template control flow.
- Use @if, @for, and @switch where supported.
- Use meaningful tracking expressions in @for blocks.
- Prefer signal-based inputs and outputs where appropriate.
- Use ChangeDetectionStrategy.OnPush where appropriate.
- Use lazy loading for feature routes.
- Keep components focused on a single responsibility.
- Avoid unnecessarily large components.
- Avoid unnecessary lifecycle hooks.
- Follow the project's existing Angular naming conventions.

## TypeScript Best Practices

- Avoid the any type.
- Prefer explicit domain models and interfaces.
- Use unknown when the type is genuinely uncertain.
- Narrow unknown values safely.
- Avoid unnecessary type assertions.
- Use readonly where mutation is not intended.
- Prefer descriptive names.
- Avoid magic numbers and unexplained string constants.
- Do not suppress TypeScript errors without justification.

## Folder Architecture

Organize the application by feature.

src/app/
  core/
    auth/
    config/
    guards/
    interceptors/
    services/

  shared/
    components/
    directives/
    pipes/
    models/
    utils/

  layouts/
    auth-layout/
    workspace-layout/

  features/
    auth/
    dashboard/
    workspaces/
    members/
    notes/
    tasks/
    bookmarks/
    calendar/
    files/
    settings/

  store/
    auth/
    workspace/
    ui/
    notifications/

Create additional directories only when necessary.

## Architecture Responsibilities

### Core

Contains application-wide infrastructure, singleton services,
authentication infrastructure, guards, and interceptors.

### Shared

Contains reusable presentation components, directives, pipes,
utilities, and shared types.

Shared components should not depend on specific business features.

### Features

Contains feature-specific pages, components, services,
models, routes, and state.

Keep feature-specific logic within its feature directory.

### Layouts

Contains application shells, navigation, sidebars, headers,
and shared page structures.

### Store

Contains genuinely application-wide NgRx state.

Feature-specific state should remain within its feature.

## Component Design

- Separate presentation from business logic when beneficial.
- Keep templates readable.
- Move complex calculations out of templates.
- Avoid calling expensive methods from templates.
- Use computed signals for derived local state.
- Use effects only for appropriate side effects.
- Avoid using effects to propagate state unnecessarily.
- Keep reusable components configurable.
- Prefer composition over inheritance.

## PrimeNG Guidelines

PrimeNG is the primary UI component library.

Use PrimeNG for:

- Buttons
- Dialogs
- Form controls
- Select menus
- Tables
- Menus
- Tooltips
- Toast notifications
- Confirmation dialogs
- Date pickers
- Loading indicators
- Tabs
- Overlays

Rules:

- Use existing PrimeNG components before building replacements.
- Import only required components.
- Use PrimeIcons for consistent interface icons.
- Use the configured PrimeNG theme.
- Prefer design tokens and supported customization APIs.
- Avoid fragile overrides of internal component styles.
- Avoid unnecessary use of ::ng-deep.
- Do not introduce another component library without approval.
- Ensure keyboard accessibility and appropriate ARIA labels.

## Tailwind CSS Guidelines

Use Tailwind CSS v4 for:

- Layouts
- Spacing
- Responsive design
- Typography
- Alignment
- Grid and flexbox
- Custom presentation components

Rules:

- Use the PrimeNG Tailwind integration.
- Prefer semantic theme utilities where available.
- Avoid hardcoded colors when theme tokens exist.
- Maintain consistent spacing and sizing.
- Avoid unnecessary inline styles.
- Use custom CSS only when utility classes are insufficient.
- Preserve the configured CSS layer order.
- Do not use obsolete Tailwind v3 configuration patterns.

## Design System

Alcove should have a calm, modern, minimal, and approachable
visual identity.

Suggested initial brand direction:

- Primary accent: Sage green
- Dark background: Charcoal
- Light background: Ivory
- Secondary accent: Muted sand

These colors are provisional until the design system is finalized.

Design principles:

- Consistent spacing.
- Clear visual hierarchy.
- Accessible contrast.
- Minimal visual clutter.
- Subtle animations.
- Responsive layouts.
- Consistent border radius.
- Predictable interaction patterns.
- Meaningful loading, empty, success, and error states.

Do not introduce random colors or inconsistent styling.

## Application Layout

The authenticated application should support:

- Workspace switcher
- Collapsible module sidebar
- Main content area
- Workspace header
- Global search
- Notifications
- User profile menu

The sidebar must reflect the active workspace's enabled modules.

Do not display inaccessible actions or disabled modules
as available functionality.

Frontend visibility rules do not replace backend authorization.

## Theme Management

Support both light and dark themes.

- Use the configured PrimeNG theme preset.
- Use a shared dark-mode selector such as .app-dark.
- Keep Tailwind and PrimeNG theme behavior synchronized.
- Persist non-sensitive theme preferences appropriately.
- Avoid duplicating theme state.
- Ensure all new components work in both themes.

## State Management Strategy

Use the appropriate state management mechanism for each case.

### Angular Signals

Use for:

- Local component state
- UI interactions
- Derived values
- Component-specific loading state
- Temporary form-related UI state

### RxJS

Use for:

- HTTP requests
- Asynchronous streams
- Search debouncing
- Event streams
- Request cancellation
- Combining asynchronous data

### NgRx Store

Use for shared application-wide state:

- Authentication
- Current user
- Active workspace
- Workspace membership
- Workspace permissions
- Enabled workspace modules
- Global UI preferences
- Notifications

### NgRx Effects

Use for:

- API requests associated with store actions
- Asynchronous workflows
- External side effects
- Coordinating state transitions

### NgRx Entity

Use for normalized collections where beneficial:

- Workspaces
- Members
- Notes
- Tasks
- Bookmarks

### NgRx SignalStore

Use for encapsulated feature state when appropriate.

Do not manage the same state simultaneously using
NgRx Store, SignalStore, and local signals.

Do not introduce global state for every component.

## NgRx Conventions

- Use descriptive action names.
- Prefer event-oriented actions.
- Keep reducers pure.
- Keep state immutable and serializable.
- Use selectors for derived store state.
- Keep effects focused and predictable.
- Handle loading, success, and failure explicitly.
- Do not perform HTTP requests inside reducers.
- Do not store passwords or sensitive credentials.
- Clear user-specific state on logout.
- Clear or reload workspace-specific state when switching workspaces.
- Prevent stale responses from a previous workspace from
  overwriting the current workspace state.

## RxJS Conventions

- Avoid nested subscriptions.
- Use the async pipe or signal interop where appropriate.
- Use takeUntilDestroyed for subscriptions requiring cleanup.
- Use switchMap for cancellable requests such as searches.
- Use exhaustMap for operations where duplicate submissions
  must be ignored.
- Use concatMap when execution order must be preserved.
- Use mergeMap only when concurrent execution is appropriate.
- Handle errors without terminating long-lived effect streams.
- Avoid unnecessary Subject and BehaviorSubject instances.
- Do not convert every observable into a signal without reason.

## Routing

Angular is responsible for frontend page navigation.

- Use lazy-loaded feature routes.
- Use nested routes for workspace modules.
- Use route guards for navigation control.
- Use route parameters for workspace context.
- Prefer relative navigation where appropriate.
- Provide appropriate not-found and unauthorized pages.
- Place wildcard routes last.
- Do not duplicate Laravel API routing.

Suggested route structure:

- /login
- /register
- /forgot-password
- /dashboard
- /workspaces
- /workspaces/new
- /workspaces/:workspaceId
- /workspaces/:workspaceId/notes
- /workspaces/:workspaceId/tasks
- /workspaces/:workspaceId/bookmarks
- /workspaces/:workspaceId/calendar
- /workspaces/:workspaceId/members
- /workspaces/:workspaceId/settings
- /settings/profile
- /settings/preferences

These routes are planned and should only be created when
their corresponding features are implemented.

## API Communication

- Use Angular HttpClient.
- Use typed request and response models.
- Use relative URLs beginning with /api/v1.
- Keep HTTP communication within appropriate services.
- Use interceptors for cross-cutting HTTP behavior.
- Do not hardcode backend hostnames.
- Do not duplicate backend business logic.
- Handle HTTP errors consistently.
- Support pagination and filtering when provided by the API.
- Do not expose sensitive API response data unnecessarily.

## Authentication

Use Laravel Sanctum cookie-based SPA authentication.

- Request /sanctum/csrf-cookie before authentication
  when required.
- Preserve Angular's XSRF protection.
- Use the configured development proxy.
- Restore authentication state from the backend.
- Handle expired sessions gracefully.
- Handle 401, 403, 419, and 422 responses appropriately.
- Do not store authentication tokens in localStorage.
- Do not persist passwords or credentials.
- Clear protected application state on logout.

## Forms

- Prefer typed reactive forms for complex forms.
- Provide appropriate client-side validation.
- Display Laravel validation errors correctly.
- Prevent duplicate submissions.
- Display loading states during submissions.
- Preserve user input when recoverable errors occur.
- Use accessible labels and validation messages.
- Treat backend validation as authoritative.

## Accessibility

- Use semantic HTML.
- Ensure keyboard navigation.
- Provide visible focus indicators.
- Use accessible form labels.
- Provide appropriate accessible names for icon-only buttons.
- Maintain sufficient color contrast.
- Do not rely solely on color to communicate status.
- Respect reduced-motion preferences where practical.

## Performance

- Lazy-load feature routes.
- Avoid unnecessary dependencies.
- Avoid unnecessary API requests.
- Avoid expensive template calculations.
- Paginate large collections.
- Use virtual scrolling where justified.
- Cancel obsolete requests when appropriate.
- Avoid rendering large hidden component trees.

## Testing

Use the test framework configured in the project.

Test:

- Components
- Services
- Route guards
- HTTP interceptors
- Reducers
- Selectors
- Effects
- Form validation
- Workspace switching
- Authentication state
- Permission-based interface behavior

Do not introduce a new testing framework without approval.

## Development Commands

Run from the repository root.

Build:

    docker compose exec frontend npm run build

Run tests:

    docker compose exec frontend npm test -- --watch=false

Inspect dependencies:

    docker compose exec frontend npm list --depth=0

Generate components:

    docker compose exec frontend npx ng generate component

Use the existing project scripts and installed CLI.

## Completion Requirements

Before completing frontend changes:

- Verify TypeScript compilation.
- Verify Angular build.
- Run relevant tests.
- Check responsive behavior when applicable.
- Check light and dark themes when applicable.
- Verify loading, empty, and error states.
- Verify workspace context and permission handling.
- Report anything that could not be verified.
