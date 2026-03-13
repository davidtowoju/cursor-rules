---
id: "plugins/membercore-connect/conventions"
description: "MemberCore Connect plugin-specific conventions, naming, hooks, database, and workflow rules"
layer: "plugin"
priority: 300
alwaysApply: true
globs:
  - "**/*.php"
tags:
  - membercore-connect
  - conventions
  - plugin
---

# MemberCore Connect — Plugin Conventions

## Documentation Rules

All documentation must be added to `docs/architecture.md`.

- Do NOT create separate .md files (like INTEGRATION.md, API.md, etc.)
- Always update `docs/architecture.md` instead.
- Use the table of contents to organize sections.
- Add new sections to the appropriate place in architecture.md.
- `docs/architecture.md` is the single source of truth for everything about Connect.

## Code Style

- Use **4 spaces for indentation** (not tabs).
- Strictly typed PHP — always use type hints.
- Follow PSR-12 coding standards.
- Use `declare(strict_types=1);` at the top of all PHP files.

## Naming Conventions

- **Adapters:** `{AddonName}Adapter` (e.g., `CoachKitAdapter`)
- **Services:** `{Purpose}Service` (e.g., `MessagingService`)
- **Models:** Singular nouns (e.g., `Room`, `Message`, not `Rooms`, `Messages`)
- **Constants:** `SCREAMING_SNAKE_CASE` (e.g., `SOURCE_TYPE`)

## Architecture Patterns

### Adapters

- Always implement `AdapterInterface`.
- Define a `SOURCE_TYPE` constant on each adapter.
- Place in `src/Adapters/` directory.
- Register in `Bootstrap.php` on the `plugins_loaded` hook.

### Services

- Extend `GroundLevel\Container\Service`.
- Business logic goes in services, not controllers.
- Register in `Bootstrap.php` container.

### Models

- Extend `GroundLevel\Database\Models\PersistedModel`.
- One model per database table.
- Static methods for queries, instance methods for single records.

### Controllers

- Handle HTTP/AJAX requests only.
- Delegate business logic to services.
- Use nonce validation for all requests.

## Testing

- Write tests for all new functionality.
- Tests go in `tests/TestCases/`.
- Use descriptive test names: `test_user_can_send_message_to_room`.
- Mock external dependencies.

## Hooks

### Action Hooks

Prefix all action hooks with `mccon_`:

- `mccon_room_created`
- `mccon_message_sent`
- `mccon_participant_added`

### Filter Hooks

Prefix all filter hooks with `mccon_`:

- `mccon_messages_ui_data`
- `mccon_before_send_message`
- `mccon_can_create_room`

## Database

- Prefix all tables with `mccon_`.
- Use Ground Level database service for table management.
- Define schemas in `src/Database/schemas/`.
- Always use prepared statements.

## Add-on Dependencies

When using classes from add-ons (CoachKit, Circles, etc.):

- Always check if the class exists first.
- Use fully qualified class names with namespaces.
- Linters will show "undefined" errors for cross-plugin dependencies — this is expected.

```php
// CORRECT
if (class_exists('membercore\\coachkit\\models\\Group')) {
    $group = new \membercore\coachkit\models\Group($id);
}

// INCORRECT — no existence check
$group = new \membercore\coachkit\models\Group($id);
```

## Common Mistakes to Avoid

1. Creating separate documentation files instead of updating `docs/architecture.md`.
2. Using raw strings instead of adapter constants for source types.
3. Putting business logic in controllers instead of services.
4. Forgetting nonce validation on AJAX/HTTP handlers.
5. Not checking if users are participants before allowing actions.
6. Hardcoding table names instead of using models.
7. Using tabs instead of 4-space indentation.

## When Adding New Features

1. Update `docs/architecture.md` with:
   - Feature description
   - API documentation
   - Integration examples
   - Testing instructions

2. Add tests in `tests/TestCases/`.

3. Follow existing patterns — look at similar features for reference.

4. Fire appropriate `mccon_` action hooks for extensibility.

5. Update the changelog section in `docs/architecture.md`.

## PR Description Format

```
## What Changed
Brief description of the change

## Files Modified
- src/Services/MessagingService.php - Added XYZ
- docs/architecture.md - Documented new feature

## Testing
- [ ] Unit tests added
- [ ] Manual testing completed
- [ ] Edge cases considered

## Documentation
- [ ] Updated architecture.md
- [ ] Added code examples
- [ ] Updated changelog
```
