---
id: "base/debugging"
description: "Development debugging rules: allowed functions, usage patterns, and cleanup process"
layer: "base"
priority: 150
alwaysApply: true
globs:
  - "**/*.php"
tags:
  - debugging
  - development
  - wordpress
---

# Development & Debugging Rules

## Debug Functions - ALLOWED DURING DEVELOPMENT

**Status:** ACTIVE - Debug functions are currently ALLOWED

The following debug functions are **explicitly permitted** during active development:

### Allowed Debug Functions

```php
// Dump and die (stops execution)
dd($variable);
dd('checkpoint', $data, $moreData);

// Dump and continue (doesn't stop execution)
dump($variable);
dump('checkpoint', $data);

// Symfony VarDumper functions (via composer require-dev)
dump($var);
dd($var);

// WordPress debug logging
error_log(print_r($data, true));
error_log('Debug checkpoint: ' . $message);
```

### When to Use Debug Functions

**Good use cases:**
```php
// Debugging complex data structures
dd($model->toArray());

// Checkpoint debugging
dump('Before service call');
$result = $service->doSomething();
dump('After service call', $result);

// Investigating model attributes
dd($model->getAttribute('source_type'));

// Checking container contents
dd($container->get(SomeService::class));

// Verifying hook execution
add_action('init', function() {
    dump('Init hook fired');
});
```

**Bad use cases (use proper logging instead):**
```php
// Don't use dd() in production error handling
try {
    $result = $service->process();
} catch (Exception $e) {
    dd($e);  // Bad - breaks application
}

// Use proper error logging instead
try {
    $result = $service->process();
} catch (Exception $e) {
    error_log('Error in process: ' . $e->getMessage());
    // Handle gracefully
}
```

### Debug Function Locations

**Acceptable locations:**
- Adapters (during development)
- Controllers (debugging AJAX requests)
- Services (tracing business logic)
- Models (investigating data)
- Bootstrap (checking initialization)
- Jobs (debugging background tasks)
- Test files (always fine in tests)

**Review before commit:**
- Always review debug statements before committing
- Consider if the debug reveals a need for better logging
- Remove exploratory debugging after issue is resolved

### Alternative Debugging Tools

Consider these alternatives for specific scenarios:

```php
// Development logging (persists, doesn't stop execution)
if (defined('WP_DEBUG') && WP_DEBUG) {
    error_log('Debug info: ' . print_r($data, true));
}

// Conditional debugging
if (isset($_GET['debug']) && current_user_can('manage_options')) {
    dump($complexData);
}

// WordPress Query Monitor plugin
do_action('qm/debug', $data);

// Xdebug breakpoints (no code needed)
// Set breakpoint in IDE instead of dd()
```

### Comments Are Your Friend

When using debug functions, add a comment explaining why:

```php
// TODO: Remove after investigating creation bug
dd('Participants:', $participants);

// Debug: Checking if adapter is registered
dump('Available adapters:', $registry->all());

// Temporary: Verifying getAttribute pattern works
dd($model->getAttribute('source_type'));
```

## Cleanup Process

When you are ready to remove debug statements, say:
- "cleanup debug statements"
- "remove debugging code"
- "production ready cleanup"

At that point:
1. Search for all `dd()` and `dump()` calls
2. Review each one
3. Remove unnecessary debug code
4. Keep legitimate error logging
5. Update this rule file to DISABLED status

## Production Safeguards

**Pre-deployment checklist:**
- [ ] Search codebase for `dd(` and `dump(`
- [ ] Remove or comment out all debug statements
- [ ] Verify no debug output in AJAX responses
- [ ] Check browser console for debug output
- [ ] Review error logs for debug messages

## Alternative: Conditional Debugging

For ongoing debugging needs, use conditional checks:

```php
// Only active for admins
if (current_user_can('manage_options') && isset($_GET['debug'])) {
    dump('Admin debug info:', $data);
}

// Only active in development environment
if (defined('WP_ENVIRONMENT_TYPE') && WP_ENVIRONMENT_TYPE === 'local') {
    dd('Local dev only:', $result);
}

// Only active with a plugin debug constant
if (defined('PLUGIN_DEBUG') && PLUGIN_DEBUG) {
    dump('Debug mode active');
}
```

## Rule Status

**Current Status:** ACTIVE

This rule will remain ACTIVE until you explicitly request cleanup. At that point:
1. A comprehensive cleanup pass will be done
2. This rule will be marked DISABLED or removed
3. Future dd() and dump() calls will be flagged

---

**Remember:** Debug functions are tools, not solutions. Use them to understand problems, then implement proper solutions with appropriate logging and error handling.
