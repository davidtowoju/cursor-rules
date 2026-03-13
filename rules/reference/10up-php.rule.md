---
id: "reference/10up-php"
description: "10up PHP best practices — WP_Query, caching, validation, patterns"
layer: "reference"
priority: 500
alwaysApply: true
tags:
  - "reference"
  - "php"
---

# 10up PHP Best Practices

Curated from 10up Engineering Best Practices. Actionable rules for performant, secure WordPress PHP.

---

## WP_Query Optimization

### Disable unnecessary sub-queries

A default `WP_Query` runs **five queries**. Disable what you don't need:

```php
new WP_Query( [
    'no_found_rows'          => true,  // Skip SQL_CALC_FOUND_ROWS when no pagination needed
    'update_post_meta_cache' => false, // Skip if not using post meta
    'update_post_term_cache' => false, // Skip if not using taxonomy terms
    'fields'                 => 'ids', // Return only IDs when that's all you need
] );
```

### Never use `posts_per_page => -1`

This is a performance hazard. Set a reasonable upper limit instead:

```php
new WP_Query( [ 'posts_per_page' => 500 ] );
```

### Avoid `post__not_in`

Filter unwanted posts in PHP instead — it's faster and cache-friendly:

```php
$query = new WP_Query( [
    'posts_per_page' => 30 + count( $exclude_ids ),
] );
while ( $query->have_posts() ) {
    $query->the_post();
    if ( in_array( get_the_ID(), $exclude_ids, true ) ) {
        continue;
    }
    // Process post...
}
```

### Avoid multi-dimensional queries

Each extra taxonomy or meta dimension joins another DB table. Query by the minimum dimensions and filter in PHP.

### Use taxonomies for lookups, not post meta

Post meta storage does not facilitate efficient post lookups. Use taxonomy terms for classifying/grouping posts. Reserve post meta for data specific to a single post.

### Build arrays for key lookup, not value search

`in_array()` is O(n) and doesn't scale. Use `isset()` on associative arrays (O(1)):

```php
$allowed = [ 'foo' => true, 'bar' => true ];
if ( isset( $allowed['bar'] ) ) { /* found */ }
```

If forced to use `in_array()`, always pass `true` as the third parameter for strict comparison.

---

## WP_Query vs get_posts() vs query_posts()

| Function | Use when... |
|---|---|
| `WP_Query` | Default choice. Runs all filters, supports caching. |
| `get_posts()` | Only when you intentionally want to bypass filters (it calls WP_Query internally with `suppress_filters => true`). |
| `query_posts()` | **Never use.** Replaces the main query, causes re-queries, not performant. |

---

## Caching

### Object Cache pattern

Always check cache before querying. Generate on miss:

```php
function prefix_get_expensive_data() {
    $data = wp_cache_get( 'prefix_expensive_data', 'my_group' );

    if ( false === $data ) {
        $data = new WP_Query( /* ... */ );
        wp_cache_set( 'prefix_expensive_data', $data->posts, 'my_group', 5 * MINUTE_IN_SECONDS );
    }

    return $data;
}
```

### Avoid race conditions — prime cache proactively

Don't let visitors trigger cache rebuilds under high traffic. Instead, hook into relevant actions to refresh the cache before it goes stale:

```php
add_action( 'wp_update_comment_count', 'prefix_refresh_cache', 10, 3 );

function prefix_refresh_cache( $post_id, $new, $old ) {
    prefix_get_expensive_data( true ); // force refresh
}
```

### Transients vs Object Cache

- **Without persistent object cache**: transients write to `wp_options`, object cache lasts only per page load.
- **With persistent cache** (Redis/Memcache): transients become wrappers for `WP_Object_Cache` and behave identically.
- Never create non-expiring transients — they autoload on every page and degrade performance.

### Cache remote requests

All third-party HTTP requests must be cached:

```php
function prefix_get_remote_data() {
    $data = wp_cache_get( 'prefix_remote_data' );
    if ( false === $data ) {
        $response = wp_remote_get( 'https://api.example.com/data' );
        $data     = wp_remote_retrieve_body( $response );
        wp_cache_set( 'prefix_remote_data', $data, '', HOUR_IN_SECONDS );
    }
    return $data;
}
```

### Page caching considerations

- Frontend AJAX should use the Rewrite Rules API, not `admin-ajax.php` (which bootstraps WP uncached).
- Don't rely on `$_SERVER`, `$_COOKIE`, or user-specific server-side logic in cached pages — use JS for user-specific behavior.

---

## Data Storage Guidelines

| Storage | Best for |
|---|---|
| Options | Settings (small, mostly static). Keep `wp_options` under 500 rows. Only autoload what's needed on every page. |
| Post Meta | Data specific to a single post. Not for querying groups of posts. |
| Taxonomies | Classifying/grouping posts. Efficient for cross-post lookups. |
| Custom Post Types | Variable amounts of structured data (products, events, etc.). |
| Object Cache | Temporary computed data. Can be cleared anytime. |

### Database writes

- Do not write to the database on frontend pages (performance + race conditions).
- Set `$autoload` to `false` for options not needed on every page load.

---

## Input Validation and Sanitization

### Validate input, escape output

- **Validation** = ensure data matches expected format (preferred).
- **Sanitization** = ensure data conforms to standards.
- **Escaping** = ensure output is safe for its context.

### Key WordPress functions

**Input (save to DB):**
- `absint()` — non-negative integer
- `sanitize_text_field()` — general text
- `sanitize_email()`, `sanitize_url()`, `sanitize_file_name()`
- `wp_kses_post()` — allow safe HTML

**Output (display to user) — always late-escape:**
- `esc_html()` — strips all HTML
- `esc_attr()` — safe for HTML attributes
- `esc_url()` — safe URLs
- `wp_json_encode()` — safe for inline JS data
- `wp_kses_post()` — safe HTML subset (use sparingly, slow due to regex)

**Translations — use combined escape+translate functions:**
- `esc_html__()`, `esc_html_e()`, `esc_html_x()`
- `esc_attr__()`, `esc_attr_e()`, `esc_attr_x()`

### Raw SQL

Always use `$wpdb->prepare()`:

```php
$wpdb->get_results(
    $wpdb->prepare( "SELECT id FROM $wpdb->posts WHERE ID = %d", absint( $post_id ) )
);
```

### Nonces

All update/delete actions require nonce verification:

```php
// In form:
wp_nonce_field( 'my_action' );

// On processing:
if ( ! empty( $_POST['_wpnonce'] ) && wp_verify_nonce( $_POST['_wpnonce'], 'my_action' ) ) {
    // Safe to proceed
}
```

---

## Design Patterns

### Namespacing

Namespace all PHP code outside theme templates:

```php
namespace Caseproof\PluginName\Feature;

use Caseproof\PluginName\Common\SomeClass;
```

### Autoloading

Use PSR-4 autoloading via Composer. Register in `composer.json`:

```json
{
    "autoload": {
        "psr-4": {
            "Caseproof\\PluginName\\": "includes/"
        }
    }
}
```

### Avoid closures in hook callbacks

Closures cannot be removed with `remove_action()`/`remove_filter()`. Use named functions or class methods:

```php
// Bad — cannot be unhooked
add_action( 'init', function() { /* ... */ } );

// Good
add_action( 'init', 'prefix_init_handler' );
add_action( 'init', [ $this, 'init_handler' ] );
```

### Avoid registering hooks in __construct

Tightly couples hooks to instantiation. Use a separate `register()` or `init()` method. This makes unit testing much easier.

### Structure rules

- **No singletons** — they cause more maintainability problems than they solve.
- **No global variables** — pass objects as parameters or use a factory/container.
- **No sessions** — use cookies or client-side storage. Sessions break page caching and add hosting complexity.
- **Prefer `protected` over `private`** for class members (allows extension).
- Document hidden dependencies (API functions, superglobals) in docblocks.

### Asset versioning

Use a constant for version, reference when enqueuing:

```php
define( 'PLUGIN_VERSION', '1.0.0' );
wp_register_script( 'my-script', plugin_dir_url( __FILE__ ) . 'js/app.js', [], PLUGIN_VERSION );
```

### Avoid heredoc/nowdoc

They make late escaping impossible. Use traditional concatenation or `get_template_part()` as a basic template engine.

---

## Code Style Essentials

- Follow WordPress PHP Coding Standards.
- Use **Yoda conditions**: `if ( true === $value )` — prevents accidental assignment.
- Always use braces for control structures, even single-line.
- Use `===` strict comparison unless there's a documented reason not to.
- All text strings must be internationalized with a unique text domain.
- Never store text domains or translatable strings in variables or constants.

```php
// Correct
$string = sprintf( __( '%d minutes left', 'my-plugin' ), $number );

// Wrong — translation tools can't scan variables
$string = __( "$number minutes left", 'my-plugin' );
```
