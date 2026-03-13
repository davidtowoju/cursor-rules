---
id: "frameworks/ground-level/services"
description: "Ground Level Service class patterns, registration, and container awareness"
layer: "framework"
priority: 210
alwaysApply: true
globs:
  - "**/*.php"
tags:
  - ground-level
  - services
  - container
---

# Ground Level — Service Patterns

## Service Class Pattern

All services extend `GroundLevel\Container\Service`. The constructor automatically receives the container via the parent class — do not define `__construct` unless adding custom logic.

```php
namespace membercore\connect\Services;

use membercore\connect\GroundLevel\Container\Service;

class MessagingService extends Service
{
    public function sendMessage(int $roomId, int $senderId, string $messageText)
    {
        // Access other services via container
        $registry = $this->getContainer()->get(AdapterRegistry::class);

        // Service logic here
    }
}
```

## Service Registration in Bootstrap

Register services in `Bootstrap::init()`:

```php
public function init(): void
{
    $container = $this->container();

    // Register a service (lazy — created on first access)
    $container->addService(
        MessagingService::class,
        static function () use ($container): MessagingService {
            return new MessagingService($container);
        }
    );

    // Register with auto-initialization (third parameter = true)
    // This instantiates the service immediately
    $container->addService(
        AdapterRegistry::class,
        static function () use ($container): AdapterRegistry {
            return new AdapterRegistry($container);
        },
        true  // Initialize immediately
    );
}
```

## Container Awareness — HasStaticContainer Trait

For controllers, jobs, and models that need static access to the container, use the `HasStaticContainer` trait:

```php
use membercore\connect\GroundLevel\Container\Concerns\HasStaticContainer;

class MessageController
{
    use HasStaticContainer;

    public function handleSendMessage(): void
    {
        // Access container statically
        $service = static::getContainer()->get(MessagingService::class);
        $result = $service->sendMessage($roomId, $userId, $message);
    }
}

// Set container once in Bootstrap::init()
MessageController::setContainer($container);
```

## Common Mistake — Do Not Manually Instantiate Services

```php
// WRONG
$service = new MessagingService($container);

// CORRECT — let the container handle it
$service = $container->get(MessagingService::class);
```

## Best Practices

1. **Business logic belongs in services**, not controllers. Controllers handle HTTP/AJAX requests and delegate to services.
2. **Use the container** to resolve services — never `new` them directly.
3. **Type hint everything** — Ground Level is strictly typed.
4. **Access other services via `$this->getContainer()->get()`** inside a service.
