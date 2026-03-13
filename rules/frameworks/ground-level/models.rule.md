---
id: "frameworks/ground-level/models"
description: "Ground Level PersistedModel patterns — explicit getAttribute/setAttribute, no magic properties"
layer: "framework"
priority: 200
alwaysApply: true
globs:
  - "**/*.php"
tags:
  - ground-level
  - models
  - orm
---

# Ground Level — PersistedModel Patterns

Ground Level is an enterprise-grade framework for WordPress that favors **explicit over implicit**. There are no magic methods (`__get`, `__set`, `__isset`). All attribute access uses clear, explicit method calls with full type safety.

## Accessing Attributes — CRITICAL PATTERN

Ground Level does NOT use magic properties. You MUST use explicit methods.

```php
// CORRECT — Use explicit methods for database columns
$id = $room->getId();                              // Primary key (provided by base class)
$sourceType = $room->getAttribute('source_type');  // Database column
$sourceId = $room->getAttribute('source_id');      // Database column
$uuid = $room->getAttribute('uuid');               // Database column

// CORRECT — Use setAttribute() to modify
$room->setAttribute('source_type', 'coachkit_group');
$room->setAttribute('source_id', 123);
$room->save();  // Persist changes to database

// CORRECT — Method chaining
$room->setAttribute('display_name', 'New Name')
     ->setAttribute('source_id', 456)
     ->save();

// WRONG — Direct property access will NOT work
$id = $room->id;                    // No magic properties
$sourceType = $room->source_type;   // No magic properties
$room->display_name = 'Test';       // No magic setters
```

## Runtime / Computed Properties Pattern

For properties that are NOT stored in the database (computed, enriched data), use a private `$runtimeProperties` array with explicit typed getters and setters:

```php
class Room extends PersistedModel
{
    private array $runtimeProperties = [];

    public function getDisplayName(): ?string
    {
        // Try database column first
        $stored = $this->getAttribute('display_name');
        if (!empty($stored)) {
            return $stored;
        }
        // Fallback to runtime property
        return $this->runtimeProperties['display_name'] ?? null;
    }

    public function setDisplayName(?string $value): self
    {
        $this->runtimeProperties['display_name'] = $value;
        return $this;
    }

    public function getLatestMessage(): ?array
    {
        return $this->runtimeProperties['latest_message'] ?? null;
    }

    public function setLatestMessage(?array $value): self
    {
        $this->runtimeProperties['latest_message'] = $value;
        return $this;
    }
}
```

Usage:

```php
// Database property
$room->setAttribute('display_name', 'Group Chat')->save();

// Runtime property (not saved to database)
$room->setDisplayName('Group Chat');
$room->setLatestMessage(['message' => 'Hello', 'sender_id' => 1]);

// Accessing
$displayName = $room->getDisplayName();
$latestMsg = $room->getLatestMessage();
```

## Static Methods

Ground Level provides powerful static methods on models:

```php
// Static constructor with data
$room = Room::init([
    'source_type' => 'coachkit_group',
    'source_id' => 123,
    'uuid' => wp_generate_uuid4(),
])->save();

// Find by primary key (throws exception if not found)
$room = Room::find($roomId);

// Simple where query
$rooms = Room::where('source_type', '=', 'coachkit_group');

// Complex query with closure
$rooms = Room::query(function (Query $query) {
    $query->where('source_type', '=', 'coachkit_group')
          ->where('created', '>', '2024-01-01')
          ->orderBy('created', 'DESC')
          ->limit(10);
});

// Get all records
$allRooms = Room::all();

// Count records
$count = Room::count();
```

## Instance Methods

```php
$exists = $room->exists();            // Check if exists in database
$room->save();                        // Creates or updates automatically
$room->save($force = true);           // Force save even if no changes
$room->delete();                      // Delete from database
$room->read();                        // Refresh from database
$data = $room->toArray();             // Convert to array
$room->hasAttributeChanged('source_type');  // Check if attribute was modified
```

## Extending Models

All models extend `GroundLevel\Database\Models\PersistedModel`. One model per database table. Use static methods for queries, instance methods for single records.

## Common Mistakes

### Do not access model properties directly

```php
// WRONG
$room->id
$room->source_type

// CORRECT
$room->getId()
$room->getAttribute('source_type')
```

### Do not forget to save changes

```php
// WRONG — changes not persisted
$room->setAttribute('display_name', 'Test');

// CORRECT
$room->setAttribute('display_name', 'Test')->save();
```
