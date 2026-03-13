---
id: "base/templates"
description: "WordPress template and view patterns: purity, escaping, performance, and file structure"
layer: "base"
priority: 120
alwaysApply: true
globs:
  - "**/*.php"
tags:
  - templates
  - views
  - wordpress
  - escaping
---

# WordPress Template & View Rules

## Template Purity

**Templates render data, not business logic.**

- Templates MUST NOT perform business logic
- Templates MUST NOT make database calls
- Templates MUST NOT call services or registries
- Complex logic goes in controllers/services before rendering

**What IS allowed in templates:**
- Simple getters that are guaranteed in-memory
- Null checks and array guards
- Formatting functions

### Getter Database Boundary (Critical)

**If a method can hit the database, it is NOT allowed in templates, even if named `getSomething()`.**

Any getter used in a template loop MUST be guaranteed in-memory.
If it may query, it MUST be preloaded in the controller.

Safe getters:
- `getAttribute()` - reads from loaded model
- `getId()` - reads from memory
- `getDisplayName()` - IF preloaded as runtime property

Unsafe (even with "get" prefix):
- Any method that might call `$wpdb`
- Any method that instantiates models
- Any method calling WordPress data functions

### Wrong - business logic in template
```php
<!-- views/list.php -->
<?php
// DON'T do this in templates
$registry = $container->get(SomeRegistry::class);

foreach ($items as $item) {
    $type = $item->getAttribute('type');
    $adapter = $registry->get($type);

    if ($adapter && $adapter->isActive()) {
        $related = $adapter->getRelatedItems($item->getId());
        // More complex logic...
    }
}
?>
```

### Correct - data prepared in controller
```php
// src/Controllers/ItemController.php
public function renderList(): void {
    $service = $this->container->get(ItemService::class);

    // Prepare ALL data before template
    $items = $service->getItemsForUser(get_current_user_id());

    // Pass to template
    $data = [
        'user_id' => get_current_user_id(),
        'items'   => $items,
    ];

    extract($data);
    include {{PLUGIN_CONSTANT_PREFIX}}_PLUGIN_DIR . 'views/list.php';
}
```

## N+1 Query Prevention (Critical)

**All data must be fetched BEFORE the template, not during rendering.**

Never call methods that query the database inside template loops.
Never call services, registries, or adapters inside loops.
Always fetch related data in bulk BEFORE the template.

**Detection checklist inside `foreach` loops:**
1. Does this method touch the database?
2. Could this be fetched once for all items?
3. Should this logic be in the controller?

If yes to any, move to controller and bulk fetch.

**Performance rule:**
- Template loop = O(n) time where n = items
- NOT O(n*m) where m = queries per item
- One loop = one pass, zero queries

### Bulk fetching pattern
```php
// Controller: bulk fetch related data
public function renderList(): void {
    // 1. Get items (1 query)
    $items = $service->getItems($userId);

    // 2. Collect all IDs needed
    $itemIds = array_map(fn($item) => $item->getId(), $items);
    $ownerIds = array_unique(array_map(fn($item) => $item->getAttribute('owner_id'), $items));

    // 3. Bulk fetch related data (few queries total, not N queries)
    $counts = Model::getCountsForItems($itemIds);       // 1 query
    $owners = get_users(['include' => $ownerIds]);       // 1 query

    // 4. Organize by key for O(1) lookup
    $ownersById = [];
    foreach ($owners as $owner) {
        $ownersById[$owner->ID] = $owner;
    }

    // 5. Enrich items with pre-fetched data
    foreach ($items as $item) {
        $item->setCount($counts[$item->getId()] ?? 0);
        $item->setOwner($ownersById[$item->getAttribute('owner_id')] ?? null);
    }

    // 6. Pass to template - all data preloaded
    $data = ['user_id' => $userId, 'items' => $items];
    extract($data);
    include $templatePath;
}
```

```php
<!-- Template: just renders pre-loaded data, zero queries -->
<?php foreach ($items as $item) : ?>
    <div>
        <h3><?php echo esc_html($item->getDisplayName()); ?></h3>
        <span><?php echo esc_html($item->getCount()); ?></span>

        <?php $owner = $item->getOwner(); ?>
        <?php if ($owner) : ?>
            <span><?php echo esc_html($owner->display_name); ?></span>
        <?php endif; ?>
    </div>
<?php endforeach; ?>
```

## Asset Loading

**Never enqueue assets directly in templates.**
Enqueue in hooks like `wp_enqueue_scripts` or `admin_enqueue_scripts`.
Only enqueue when the plugin UI is actually rendered, using a plugin flag or shortcode action.
Do NOT use `is_page()` unless the plugin is truly page-based.

If assets are enqueued in templates temporarily:
- Version MUST be a plugin constant (e.g., `{{PLUGIN_CONSTANT_PREFIX}}_VERSION`)
- Handles MUST be unique and prefixed (e.g., `{{PLUGIN_PREFIX}}-component-name`)

### Correct - controller-based enqueue
```php
public function renderUI(): void {
    add_action('wp_enqueue_scripts', function() {
        wp_enqueue_style(
            '{{PLUGIN_PREFIX}}-ui',
            {{PLUGIN_CONSTANT_PREFIX}}_PLUGIN_URL . 'assets/css/ui.css',
            [],
            {{PLUGIN_CONSTANT_PREFIX}}_VERSION
        );

        wp_enqueue_script(
            '{{PLUGIN_PREFIX}}-ui',
            {{PLUGIN_CONSTANT_PREFIX}}_PLUGIN_URL . 'assets/js/ui.js',
            ['jquery'],
            {{PLUGIN_CONSTANT_PREFIX}}_VERSION,
            true
        );
    });

    include {{PLUGIN_CONSTANT_PREFIX}}_PLUGIN_DIR . 'views/ui.php';
}
```

### Correct - shortcode-based enqueue
```php
public function handleShortcode(array $atts): string {
    $this->isRenderingShortcode = true;
    add_action('wp_enqueue_scripts', [$this, 'enqueueShortcodeAssets']);

    ob_start();
    $this->renderUI();
    return ob_get_clean();
}

public function enqueueShortcodeAssets(): void {
    if (!$this->isRenderingShortcode) {
        return;
    }

    wp_enqueue_style('{{PLUGIN_PREFIX}}-ui', $url, [], {{PLUGIN_CONSTANT_PREFIX}}_VERSION);
    wp_enqueue_script('{{PLUGIN_PREFIX}}-ui', $url, ['jquery'], {{PLUGIN_CONSTANT_PREFIX}}_VERSION, true);
}
```

## Escaping in Templates

Every variable printed MUST be escaped for its context.

| Context | Function | Example |
|---------|----------|---------|
| HTML text | `esc_html()` | `<div><?php echo esc_html($name); ?></div>` |
| HTML attribute | `esc_attr()` | `<input value="<?php echo esc_attr($value); ?>">` |
| URL | `esc_url()` | `<a href="<?php echo esc_url($link); ?>">` |
| Translatable text | `esc_html__()` | `<?php echo esc_html__('Send', '{{TEXT_DOMAIN}}'); ?>` |
| Translatable attr | `esc_attr__()` | `<input placeholder="<?php echo esc_attr__('Type...', '{{TEXT_DOMAIN}}'); ?>">` |
| JavaScript | `wp_json_encode()` | `const data = <?php echo wp_json_encode($data); ?>;` |

Never output unescaped translated strings.

## Array Validation

**Never assume array structure - always validate.**
Check keys exist with `!empty()` or `isset()`.
Verify types with `is_int()`, `is_string()`, etc.
Use null coalescing `??` for safe defaults.

```php
// Basic key check
<?php if (!empty($latestMessage['content'])) : ?>
    <p><?php echo esc_html($latestMessage['content']); ?></p>
<?php endif; ?>

// Type validation
<?php if (!empty($item['count']) && is_int($item['count']) && $item['count'] > 0) : ?>
    <span class="badge"><?php echo esc_html($item['count']); ?></span>
<?php endif; ?>

// Null coalescing for defaults
<?php
$count = $data['count'] ?? 0;
$display_name = $item->getAttribute('display_name') ?? __('Unnamed', '{{TEXT_DOMAIN}}');
$participants = $item->getParticipants() ?? [];
?>

// Multiple key validation
<?php if (isset($message['user_id'], $message['content']) && !empty($message['content'])) : ?>
    <div class="message">
        <?php echo esc_html($message['content']); ?>
    </div>
<?php endif; ?>
```

## Time Handling

**Always use WordPress time helpers consistently.**
Always use `current_time('timestamp')` for "now" in comparisons.
Validate date strings before `strtotime()`.

**Always include a translated suffix when showing relative time:**
```php
// Correct
printf(
    esc_html__('%s ago', '{{TEXT_DOMAIN}}'),
    human_time_diff($timestamp, current_time('timestamp'))
);

// With validation
if (!empty($date_string) && is_string($date_string)) {
    $created = strtotime($date_string);

    if ($created !== false) {
        $now = current_time('timestamp');

        printf(
            '<span class="time">%s</span>',
            sprintf(
                esc_html__('%s ago', '{{TEXT_DOMAIN}}'),
                human_time_diff($created, $now)
            )
        );
    }
}

// Alternative: custom time format
if (!empty($date_string)) {
    $timestamp = strtotime($date_string);
    if ($timestamp !== false) {
        echo esc_html(
            date_i18n(
                get_option('date_format') . ' ' . get_option('time_format'),
                $timestamp
            )
        );
    }
}
```

## Plugin URL Handling

**Use consistent, centralized URL generation.**
Define plugin URL as constant in main file. Never compute plugin paths in templates.

```php
// main.php - define constants
define('{{PLUGIN_CONSTANT_PREFIX}}_PLUGIN_FILE', __FILE__);
define('{{PLUGIN_CONSTANT_PREFIX}}_PLUGIN_DIR', plugin_dir_path(__FILE__));
define('{{PLUGIN_CONSTANT_PREFIX}}_PLUGIN_URL', plugin_dir_url(__FILE__));
define('{{PLUGIN_CONSTANT_PREFIX}}_VERSION', '1.0.0');

// In templates and classes
$css_url = {{PLUGIN_CONSTANT_PREFIX}}_PLUGIN_URL . 'assets/css/ui.css';
$template = {{PLUGIN_CONSTANT_PREFIX}}_PLUGIN_DIR . 'views/ui.php';

// Or use WordPress helper
$js_url = plugins_url('assets/js/ui.js', {{PLUGIN_CONSTANT_PREFIX}}_PLUGIN_FILE);
```

## SVG Icon Handling

For plugin-shipped, trusted SVG icons, load them from files instead of inline HTML.

```php
/**
 * Load and output a plugin-shipped SVG icon.
 *
 * Safe for plugin-shipped SVGs only. Content loaded without
 * escaping since it is trusted plugin content.
 *
 * @param string $iconName Icon filename without extension
 * @param string $class    Optional CSS class
 */
function {{PLUGIN_PREFIX}}_svg_icon(string $iconName, string $class = ''): void
{
    $iconPath = {{PLUGIN_CONSTANT_PREFIX}}_PLUGIN_DIR . 'assets/icons/' . $iconName . '.svg';

    if (!file_exists($iconPath)) {
        return;
    }

    $svg = file_get_contents($iconPath);

    if (!empty($class) && $svg !== false) {
        $svg = str_replace('<svg ', '<svg class="' . esc_attr($class) . '" ', $svg);
    }

    // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Plugin-shipped SVG, trusted content
    echo $svg;
}
```

**Only use this pattern for plugin-shipped, developer-controlled SVGs.**
Never use for user-uploaded SVGs, external SVGs, or dynamic SVG content from the database.

## Template File Requirements

Every template MUST have:

1. **Direct access protection:** `if (!defined('ABSPATH')) { exit; }`
2. **File header documenting available variables**
3. **Variable existence checks for required data**

### Common mistakes (never do)
- Never use short echo tags `<?= ?>`
- Never suppress errors with `@`
- Never mix HTML and PHP with braces - use colon syntax (`if/endif`, `foreach/endforeach`)

## Complete Template Example

```php
<?php
/**
 * Item List Template
 *
 * Displays a list of items for the current user.
 *
 * Available variables:
 * @var int   $user_id Current user ID
 * @var array $items   Array of item objects (pre-loaded with related data)
 */

// Direct access protection
if (!defined('ABSPATH')) {
    exit;
}

// Validate required variables
if (!isset($user_id, $items)) {
    esc_html_e('Required data missing.', '{{TEXT_DOMAIN}}');
    return;
}

// Generate nonce for AJAX
$action_nonce = wp_create_nonce('{{PLUGIN_PREFIX}}_item_action');
?>

<div class="{{PLUGIN_PREFIX}}-list" data-user-id="<?php echo esc_attr($user_id); ?>">

    <h2><?php esc_html_e('Items', '{{TEXT_DOMAIN}}'); ?></h2>

    <?php if (empty($items)) : ?>
        <p class="no-items">
            <?php esc_html_e('No items found.', '{{TEXT_DOMAIN}}'); ?>
        </p>
    <?php else : ?>

        <ul class="item-list">
            <?php foreach ($items as $item) : ?>
                <li class="item" data-id="<?php echo esc_attr($item->getId()); ?>">

                    <h3><?php echo esc_html($item->getDisplayName()); ?></h3>

                    <?php
                    $latest = $item->getLatestActivity();
                    ?>

                    <?php if (!empty($latest['content'])) : ?>
                        <p class="latest">
                            <?php echo esc_html($latest['content']); ?>
                        </p>
                    <?php endif; ?>

                    <?php if (!empty($latest['created']) && is_string($latest['created'])) : ?>
                        <?php
                        $created = strtotime($latest['created']);
                        if ($created !== false) :
                            $now = current_time('timestamp');
                        ?>
                            <span class="time">
                                <?php
                                printf(
                                    esc_html__('%s ago', '{{TEXT_DOMAIN}}'),
                                    human_time_diff($created, $now)
                                );
                                ?>
                            </span>
                        <?php endif; ?>
                    <?php endif; ?>

                    <?php
                    $count = $item->getUnreadCount();
                    if ($count > 0) :
                    ?>
                        <span class="badge"><?php echo esc_html($count); ?></span>
                    <?php endif; ?>

                </li>
            <?php endforeach; ?>
        </ul>

    <?php endif; ?>

</div>
```
