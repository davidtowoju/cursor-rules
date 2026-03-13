---
id: "frameworks/ground-level/jobs"
description: "Ground Level background jobs (Resque) — class pattern, container access, enqueueing"
layer: "framework"
priority: 230
alwaysApply: true
globs:
  - "**/*.php"
tags:
  - ground-level
  - jobs
  - resque
  - async
---

# Ground Level — Background Jobs (Resque)

## Job Class Pattern

Job classes use the `HasStaticContainer` trait for container access. The constructor receives an `$args` array; the actual payload is JSON-encoded in `$args['args']`.

```php
namespace membercore\connect\Jobs;

use membercore\connect\GroundLevel\Container\Concerns\HasStaticContainer;

class EmailNotificationJob
{
    use HasStaticContainer;

    public string $args;

    public function __construct(array $args)
    {
        $this->args = $args['args'];
    }

    public function perform(): void
    {
        $data = json_decode($this->args, true);
        $messageId = $data['message_id'];

        // Access services via the static container
        $service = static::getContainer()->get(MessagingService::class);

        // Do work
    }
}
```

### Container setup

Set the container on every job class in `Bootstrap::init()`:

```php
EmailNotificationJob::setContainer($container);
```

## Enqueueing Jobs

```php
use membercore\connect\GroundLevel\Support\Time;

// Enqueue immediately
(new EmailNotificationJob([
    'args' => wp_json_encode(['message_id' => $messageId])
]))->enqueue();

// Enqueue with delay (debouncing)
(new EmailNotificationJob([
    'args' => wp_json_encode(['message_id' => $messageId])
]))->enqueueIn(30, Time::UNIT_SECONDS);
```

## Best Practices

1. **Use jobs for async work** — do not block the request thread with long-running operations.
2. **JSON-encode the payload** — pass data via `wp_json_encode()` in the `args` key.
3. **Access services via `static::getContainer()`** — never instantiate services directly inside a job.
4. **Set containers in Bootstrap** — every job class that uses `HasStaticContainer` must have its container set during `init()`.
5. **Use `enqueueIn()` for debouncing** — prevents duplicate work when events fire in rapid succession.
