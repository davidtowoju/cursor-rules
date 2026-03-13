---
id: "base/performance"
description: "WordPress plugin performance best practices: queries, caching, and data structure optimization"
layer: "base"
priority: 130
alwaysApply: true
globs:
  - "**/*.php"
tags:
  - performance
  - wordpress
  - queries
  - caching
---

# WordPress Performance Best Practices

## N+1 Query Prevention

All data must be fetched BEFORE the template or loop, not during rendering. Never call methods that query the database inside template loops.

### The problem
```php
// 10 items = 30 queries (3 per item)
foreach ($items as $item) {
    $related = $service->getRelated($item->getId());       // Query 1
    $count   = Model::getCount($item->getId());             // Query 2
    $owner   = get_user_by('id', $item->getAttribute('owner_id')); // Query 3
}
```

### The solution: bulk fetching
```php
// 1. Collect all IDs
$itemIds  = array_map(fn($item) => $item->getId(), $items);
$ownerIds = array_unique(
    array_map(fn($item) => $item->getAttribute('owner_id'), $items)
);

// 2. Bulk fetch (few queries total)
$counts  = Model::getCountsForItems($itemIds);    // 1 query
$owners  = get_users(['include' => $ownerIds]);    // 1 query

// 3. Organize by key for O(1) lookup
$ownersById = [];
foreach ($owners as $owner) {
    $ownersById[$owner->ID] = $owner;
}

// 4. Enrich items
foreach ($items as $item) {
    $item->setCount($counts[$item->getId()] ?? 0);
    $item->setOwner($ownersById[$item->getAttribute('owner_id')] ?? null);
}

// 5. Pass to template - zero queries in the loop
```

**Performance rule:**
- Template loop = O(n) where n = items
- NOT O(n*m) where m = queries per item
- One loop = one pass, zero queries

## Efficient WP_Query Usage

A `WP_Query` runs five queries by default (main query, pagination calc, term cache prime, meta cache prime, and the found rows count). Eliminate the ones you do not need.

### Remove unnecessary queries

```php
$query = new WP_Query([
    'post_type'              => 'custom_type',
    'posts_per_page'         => 20,
    'no_found_rows'          => true,  // Skip SQL_CALC_FOUND_ROWS when no pagination
    'update_post_meta_cache' => false, // Skip if you won't use post meta
    'update_post_term_cache' => false, // Skip if you won't use taxonomy terms
    'fields'                 => 'ids', // Only IDs when you don't need full post objects
]);
```

### Never use posts_per_page => -1

This is a performance hazard. If there are 100,000 posts, this could crash the site. Always determine a reasonable upper limit.

```php
// Wrong
new WP_Query(['posts_per_page' => -1]);

// Correct - set a reasonable limit
new WP_Query(['posts_per_page' => 500]);
```

### Avoid post__not_in

In most cases it is faster to filter out unwanted posts in PHP instead of within the query. This also allows better caching.

```php
// Preferred - filter in PHP
$query = new WP_Query([
    'post_type'      => 'post',
    'posts_per_page' => 30 + count($exclude_ids),
]);

if ($query->have_posts()) :
    while ($query->have_posts()) :
        $query->the_post();
        if (in_array(get_the_ID(), $exclude_ids, true)) {
            continue;
        }
        the_title();
    endwhile;
endif;

// Avoid
new WP_Query([
    'post_type'      => 'post',
    'posts_per_page' => 30,
    'post__not_in'   => $exclude_ids,  // Slow with large arrays
]);
```

### Avoid multi-dimensional queries

Each extra dimension joins an extra database table. Query by the minimum number of dimensions and filter in PHP.

```php
// Avoid - 2 dimensions (category + tag join)
new WP_Query([
    'category_name' => 'cat-slug',
    'tag'           => 'tag-slug',
]);

// Better - query by one dimension, filter the other in PHP
```

### Prefer WP_Query over alternatives

- **`WP_Query`** - Full featured, respects filters, good caching.
- **`get_posts()`** - Calls WP_Query but bypasses filters by default. Use only when you explicitly need that.
- **`query_posts()`** - Never use. Replaces the main query and re-runs it. Not performant.
- **`$wpdb`** - Use only when WP_Query cannot accomplish the task (custom tables, complex joins).

### Use taxonomy queries over meta queries

Post meta is not indexed for efficient lookups. Use taxonomies for grouping/classifying posts whenever possible. If you must query by post meta, ensure it is not the main query and that results are cached.

## Caching Strategies

### Object cache (wp_cache)

Use `wp_cache_get()` / `wp_cache_set()` for expensive computations that are needed within a page load or across page loads (when a persistent cache backend is available).

```php
function get_top_items() {
    $cache_key   = 'prefix_top_items';
    $cache_group = 'custom_group';

    $items = wp_cache_get($cache_key, $cache_group);

    if (false === $items) {
        $items = new WP_Query([
            'orderby'        => 'comment_count',
            'posts_per_page' => 10,
        ]);

        if (!is_wp_error($items) && $items->have_posts()) {
            wp_cache_set($cache_key, $items->posts, $cache_group, 5 * MINUTE_IN_SECONDS);
        }
    }

    return $items;
}
```

**Key points:**
- Always check for cached value before computing.
- Always be ready to regenerate if cache is empty.
- On persistent cache backends (Memcache, Redis), transients become wrappers for the object cache.
- Cached objects can be cleared at any time; code must handle cache misses.

### Transients

Use the Transients API for data that should persist across page loads even without a persistent object cache.

```php
$data = get_transient('prefix_expensive_data');

if (false === $data) {
    $data = compute_expensive_data();
    set_transient('prefix_expensive_data', $data, HOUR_IN_SECONDS);
}
```

**Transient guidelines:**
- Always set an expiration time. Never create non-expiring transients (they are autoloaded on every page).
- On high-traffic sites without persistent caching, excessive transients fill the `wp_options` table.
- Ensure proper invalidation when underlying data changes.
- Passing `cache_results => false` to WP_Query is rarely a good idea; the default caching helps.

## Build Arrays for Key Lookup

`in_array()` has O(n) complexity and does not scale. Use `isset()` with O(1) hash lookups instead.

```php
// Preferred - O(1) lookup
$allowed = [
    'foo' => true,
    'bar' => true,
    'baz' => true,
];

if (isset($allowed[$value])) {
    // value is allowed
}

// Avoid - O(n) lookup
$allowed = ['foo', 'bar', 'baz'];

if (in_array($value, $allowed, true)) {
    // value is allowed
}
```

When building lookup structures from query results:

```php
// Index by ID for O(1) access
$usersById = [];
foreach ($users as $user) {
    $usersById[$user->ID] = $user;
}

// Now O(1) instead of searching the array
$owner = $usersById[$ownerId] ?? null;
```

If you cannot control array creation and must use `in_array()`, always pass `true` as the third parameter to enforce strict comparison.

## Summary Checklist

- [ ] No database queries inside loops (N+1)
- [ ] WP_Query uses `no_found_rows` when pagination is not needed
- [ ] WP_Query uses appropriate cache flags (`update_post_meta_cache`, `update_post_term_cache`)
- [ ] No `posts_per_page => -1` (set a reasonable limit)
- [ ] Avoid `post__not_in` (filter in PHP instead)
- [ ] Use `isset()` over `in_array()` for lookups
- [ ] Expensive operations are cached (object cache or transients)
- [ ] Transients always have an expiration time
- [ ] Related data is bulk-fetched and indexed by key
