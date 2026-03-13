---
id: "frameworks/ground-level/bootstrap"
description: "Ground Level Bootstrap lifecycle — boot, init, configureHooks, loaded"
layer: "framework"
priority: 220
alwaysApply: true
globs:
  - "**/*.php"
tags:
  - ground-level
  - bootstrap
  - hooks
  - lifecycle
---

# Ground Level — Bootstrap Lifecycle

## Lifecycle Methods

The Bootstrap class extends `GroundLevel\Package\Bootstrap` and follows a strict lifecycle order:

```php
class Bootstrap extends BaseBootstrap
{
    protected function boot(): void {
        // Phase 1: Before Container — check requirements, early bail-out
    }

    public function init(): void {
        // Phase 2: Register services with the container
    }

    protected function configureHooks(): array {
        // Phase 3: Return Hook objects for WordPress integration
    }

    public function loaded(): void {
        // Phase 4: After everything is initialized
    }
}
```

### Phase order

1. **`boot()`** — Runs before the container is available. Use for requirement checks and early bail-outs.
2. **`init()`** — Container is ready. Register all services, set static containers on controllers/jobs.
3. **`configureHooks()`** — Return an array of `Hook` model instances that declare WordPress hooks.
4. **`loaded()`** — Everything is initialized. Use for final setup steps.

## Hook Declarations with the Hook Model

Ground Level provides a `Hook` model for type-safe hook definitions. Declare hooks in `configureHooks()`:

```php
use membercore\connect\GroundLevel\Support\Models\Hook;

protected function configureHooks(): array
{
    return [
        // Simple action hook
        new Hook(
            Hook::TYPE_ACTION,
            'init',
            function (): void {
                $controller = new Controllers\MessageController();
                $controller->addHooks();
            }
        ),

        // Action with priority and accepted args
        new Hook(
            Hook::TYPE_ACTION,
            'mccon_sync_room_display_name',
            function (string $sourceType, int $sourceId, ?string $newDisplayName = null): void {
                $service = $this->container()->get(Services\MessagingService::class);
                $service->syncRoomDisplayName($sourceType, $sourceId, $newDisplayName);
            },
            10,  // Priority
            3    // Accepted args
        ),
    ];
}
```

### Hook constructor signature

```
new Hook(string $type, string $hookName, callable $callback, int $priority = 10, int $acceptedArgs = 1)
```

- `$type` — `Hook::TYPE_ACTION` or `Hook::TYPE_FILTER`
- `$hookName` — The WordPress hook name
- `$callback` — The callable to run
- `$priority` — WordPress hook priority (default 10)
- `$acceptedArgs` — Number of arguments the callback accepts (default 1)

## Best Practices

1. **Keep `boot()` lightweight** — only requirement checks.
2. **Register all services in `init()`** — this is the single place for container setup.
3. **Use Hook models** — they are type-safe and testable. Do not use raw `add_action`/`add_filter` in Bootstrap.
4. **Set static containers in `init()`** — call `Controller::setContainer($container)` and `Job::setContainer($container)` here.
