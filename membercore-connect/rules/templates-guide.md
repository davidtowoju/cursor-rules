# WordPress Template & View Patterns Guide

This guide provides detailed examples and patterns for WordPress template development in the MemberCore Connect plugin. For strict rules, see `wordpress.mdc`.

## Table of Contents
- [Asset Loading Patterns](#asset-loading-patterns)
- [Nonce Creation and Verification](#nonce-creation-and-verification)
- [Escaping Patterns](#escaping-patterns)
- [Time Handling](#time-handling)
- [Array Validation](#array-validation)
- [Form Security](#form-security)
- [Template Purity](#template-purity)
- [N+1 Query Prevention](#n1-query-prevention)
- [Plugin URL Handling](#plugin-url-handling)

---

## Asset Loading Patterns

### ❌ WRONG - Enqueuing in templates
```php
// views/messaging-ui.php
wp_enqueue_style('mccon-messaging', $url);
wp_enqueue_script('mccon-messaging', $url);
```

**Problems:**
- Assets load multiple times if template is rendered multiple times
- Breaks dependency management
- Makes conditional loading impossible

### ✅ CORRECT - Enqueue when plugin UI renders

**Option 1: Controller-based (preferred)**
```php
// src/Controllers/MessageController.php
public function renderMessagingUI(string $sourceContext): void {
    // Enqueue assets when UI is about to render
    add_action('wp_enqueue_scripts', function() {
        wp_enqueue_style(
            'mccon-messaging-ui',
            MCCON_PLUGIN_URL . 'assets/css/messaging-ui.css',
            [],
            MCCON_VERSION
        );
        
        wp_enqueue_script(
            'mccon-messaging-ui',
            MCCON_PLUGIN_URL . 'assets/js/messaging-ui.js',
            ['jquery'],
            MCCON_VERSION,
            true
        );
    });
    
    // Then render template
    include MCCON_PLUGIN_DIR . 'views/messaging-ui.php';
}
```

**Option 2: Shortcode-based**
```php
// src/Controllers/MessageController.php
public function handleMessagingShortcode(array $atts): string {
    // Set flag that shortcode is rendering
    $this->isRenderingShortcode = true;
    
    // Enqueue will check this flag
    add_action('wp_enqueue_scripts', [$this, 'enqueueShortcodeAssets']);
    
    // Render
    ob_start();
    $this->renderMessagingUI($sourceContext);
    return ob_get_clean();
}

public function enqueueShortcodeAssets(): void {
    if (!$this->isRenderingShortcode) {
        return; // Only enqueue when shortcode is present
    }
    
    wp_enqueue_style('mccon-messaging-ui', $url, [], MCCON_VERSION);
    wp_enqueue_script('mccon-messaging-ui', $url, ['jquery'], MCCON_VERSION, true);
}
```

---

## Nonce Creation and Verification

### ✅ CORRECT - Consistent field naming

**Standard: Use `nonce` as the field name everywhere**

```php
// In wp_localize_script
wp_localize_script('mccon-messaging-ui', 'mcconData', [
    'ajaxUrl' => admin_url('admin-ajax.php'),
    'nonce' => wp_create_nonce('mccon_send_message'),
]);

// In JavaScript
jQuery.ajax({
    url: mcconData.ajaxUrl,
    type: 'POST',
    data: {
        action: 'mccon_send_message',
        nonce: mcconData.nonce,  // Same field name
        message: messageContent
    }
});

// In AJAX handler
public function handleSendMessage(): void {
    check_ajax_referer('mccon_send_message', 'nonce');  // Same field name
    // ... rest of handler
}
```

### Multiple Actions Pattern
```php
// Localize with descriptive keys
wp_localize_script('mccon-messaging-ui', 'mcconData', [
    'ajaxUrl' => admin_url('admin-ajax.php'),
    'actions' => [
        'send' => 'mccon_send_message',
        'fetch' => 'mccon_fetch_messages',
        'delete' => 'mccon_delete_message',
    ],
    'nonces' => [
        'send' => wp_create_nonce('mccon_send_message'),
        'fetch' => wp_create_nonce('mccon_fetch_messages'),
        'delete' => wp_create_nonce('mccon_delete_message'),
    ],
]);

// JavaScript
jQuery.ajax({
    url: mcconData.ajaxUrl,
    data: {
        action: mcconData.actions.send,
        nonce: mcconData.nonces.send,  // Always 'nonce' field
        message: content
    }
});

// Handler
check_ajax_referer('mccon_send_message', 'nonce');
```

---

## Escaping Patterns

### Context Reference

| Context | Function | Example |
|---------|----------|---------|
| HTML text | `esc_html()` | `<div><?php echo esc_html($name); ?></div>` |
| HTML attribute | `esc_attr()` | `<input value="<?php echo esc_attr($value); ?>">` |
| URL | `esc_url()` | `<a href="<?php echo esc_url($link); ?>">` |
| Translatable text | `esc_html__()` | `<?php echo esc_html__('Send', 'membercore-connect'); ?>` |
| Translatable attr | `esc_attr__()` | `<input placeholder="<?php echo esc_attr__('Type...', 'membercore-connect'); ?>">` |
| JavaScript | `wp_json_encode()` | `const data = <?php echo wp_json_encode($data); ?>;` |

### Common Patterns

**User display names**
```php
<h3><?php echo esc_html($room->getDisplayName()); ?></h3>
```

**Data attributes**
```php
<div 
    data-room-id="<?php echo esc_attr($room->getId()); ?>"
    data-source-type="<?php echo esc_attr($room->getAttribute('source_type')); ?>"
>
```

**URLs**
```php
<a href="<?php echo esc_url(admin_url('admin.php?page=messages&room=' . $roomId)); ?>">
    <?php esc_html_e('View Messages', 'membercore-connect'); ?>
</a>
```

**Rich content (use sparingly)**
```php
// Only when user content allows formatting
<div class="message-content">
    <?php echo wp_kses_post($message->getAttribute('content')); ?>
</div>
```

---

## Time Handling

### ✅ CORRECT - Consistent WordPress time

```php
// Get latest message timestamp
$latestMessage = $room->getLatestMessage();

if (!empty($latestMessage['created']) && is_string($latestMessage['created'])) {
    $created = strtotime($latestMessage['created']);
    
    if ($created !== false) {
        $now = current_time('timestamp');
        
        // Display with translated suffix
        printf(
            '<span class="time">%s</span>',
            sprintf(
                esc_html__('%s ago', 'membercore-connect'),
                human_time_diff($created, $now)
            )
        );
    }
}
```

### Alternative: Custom time format
```php
if (!empty($latestMessage['created'])) {
    $timestamp = strtotime($latestMessage['created']);
    if ($timestamp !== false) {
        // Format: "Jan 15, 2:30 PM"
        echo esc_html(
            date_i18n(
                get_option('date_format') . ' ' . get_option('time_format'),
                $timestamp
            )
        );
    }
}
```

---

## Array Validation

### ✅ CORRECT - Always guard array access

```php
// Basic key check
<?php if (!empty($latestMessage['created'])) : ?>
    <span class="time">
        <?php echo esc_html(human_time_diff(strtotime($latestMessage['created']), current_time('timestamp'))); ?>
    </span>
<?php endif; ?>

// Type validation
<?php if (!empty($latestMessage['unread_count']) && is_int($latestMessage['unread_count']) && $latestMessage['unread_count'] > 0) : ?>
    <span class="badge"><?php echo esc_html($latestMessage['unread_count']); ?></span>
<?php endif; ?>

// Null coalescing for defaults
<?php
$roomCount = $data['room_count'] ?? 0;
$displayName = $room->getAttribute('display_name') ?? __('Unnamed Room', 'membercore-connect');
$participants = $room->getParticipants() ?? [];
?>

// Multiple key validation
<?php if (isset($message['user_id'], $message['content']) && !empty($message['content'])) : ?>
    <div class="message">
        <?php echo esc_html($message['content']); ?>
    </div>
<?php endif; ?>
```

---

## Form Security

### Complete Form Pattern

```php
<form method="post" id="mccon-send-message-form" data-room-id="<?php echo esc_attr($roomId); ?>">
    <?php 
    // 1. REQUIRED - Nonce field
    wp_nonce_field('mccon_send_message', 'nonce'); 
    ?>
    
    <textarea 
        name="message_content" 
        id="message-content"
        placeholder="<?php esc_attr_e('Type your message...', 'membercore-connect'); ?>"
        required
    ></textarea>
    
    <!-- 2. REQUIRED - Hidden action -->
    <input type="hidden" name="action" value="mccon_send_message">
    <input type="hidden" name="room_id" value="<?php echo esc_attr($roomId); ?>">
    
    <button type="submit" class="button button-primary">
        <?php esc_html_e('Send Message', 'membercore-connect'); ?>
    </button>
</form>
```

### AJAX Handler Pattern

```php
public function handleSendMessage(): void {
    // 1. Verify nonce
    check_ajax_referer('mccon_send_message', 'nonce');
    
    // 2. Check capability
    if (!current_user_can('read')) {
        wp_send_json_error([
            'message' => __('You do not have permission to send messages.', 'membercore-connect')
        ]);
    }
    
    // 3. Sanitize input
    $roomId = isset($_POST['room_id']) ? absint($_POST['room_id']) : 0;
    $content = isset($_POST['message_content']) 
        ? wp_kses_post(wp_unslash($_POST['message_content'])) 
        : '';
    
    // 4. Validate
    if (empty($content)) {
        wp_send_json_error([
            'message' => __('Message cannot be empty.', 'membercore-connect')
        ]);
    }
    
    if ($roomId <= 0) {
        wp_send_json_error([
            'message' => __('Invalid room ID.', 'membercore-connect')
        ]);
    }
    
    // 5. Business logic
    try {
        $messagingService = static::getContainer()->get(MessagingService::class);
        $message = $messagingService->sendMessage($roomId, get_current_user_id(), $content);
        
        // 6. Return success
        wp_send_json_success([
            'message' => __('Message sent successfully.', 'membercore-connect'),
            'data' => [
                'id' => $message->getId(),
                'content' => $message->getAttribute('content'),
                'created' => $message->getAttribute('created'),
            ]
        ]);
    } catch (\Exception $e) {
        wp_send_json_error([
            'message' => __('Failed to send message.', 'membercore-connect'),
            'error' => $e->getMessage()
        ]);
    }
}
```

---

## Template Purity

### ❌ WRONG - Business logic in template
```php
<!-- views/messaging-ui.php -->
<?php
// DON'T do this in templates
$registry = app()->container()->get(AdapterRegistry::class);

foreach ($rooms as $room) {
    $sourceType = $room->getAttribute('source_type');
    $adapter = $registry->get($sourceType);
    
    if ($adapter && $adapter->isActive()) {
        $participants = $adapter->getRoomParticipants($room->getId());
        $displayName = $adapter->getDisplayName($room->getAttribute('source_id'));
        
        // More complex logic...
    }
}
?>
```

### ✅ CORRECT - Data prepared in controller
```php
// src/Controllers/MessageController.php
public function renderMessagingUI(string $sourceContext): void {
    $messagingService = static::getContainer()->get(MessagingService::class);
    
    // Prepare ALL data before template
    $rooms = $messagingService->getRoomsForUser(
        get_current_user_id(), 
        true,  // Include messages
        $sourceContext
    );
    
    // Additional processing if needed
    $enrichedRooms = array_map(function($room) {
        // Add any computed data
        return $room;
    }, $rooms);
    
    // Pass to template
    $data = [
        'user_id' => get_current_user_id(),
        'rooms' => $enrichedRooms,
        'source_context' => $sourceContext,
        'plugin_url' => MCCON_PLUGIN_URL,
    ];
    
    extract($data);
    include MCCON_PLUGIN_DIR . 'views/messaging-ui.php';
}
```

```php
<!-- views/messaging-ui.php -->
<?php foreach ($rooms as $room) : ?>
    <div class="room-item" data-room-id="<?php echo esc_attr($room->getId()); ?>">
        <h3><?php echo esc_html($room->getDisplayName()); ?></h3>
        
        <?php 
        // Simple getter - preloaded data
        $latestMessage = $room->getLatestMessage();
        if (!empty($latestMessage['content'])) : 
        ?>
            <p><?php echo esc_html($latestMessage['content']); ?></p>
        <?php endif; ?>
    </div>
<?php endforeach; ?>
```

---

## N+1 Query Prevention

### ❌ WRONG - Queries in template loop
```php
<!-- Template file -->
<?php foreach ($rooms as $room) : ?>
    <?php
    // Each of these is a database query!
    $sourceType = $room->getAttribute('source_type');
    $adapter = $registry->get($sourceType);
    $participants = $adapter->getRoomParticipants($room->getId());  // Query 1
    $unreadCount = Message::getUnreadCount($room->getId());          // Query 2
    $owner = get_user_by('id', $room->getAttribute('owner_id'));    // Query 3
    ?>
    <div>
        <h3><?php echo esc_html($room->getDisplayName()); ?></h3>
        <p><?php echo esc_html(count($participants)); ?> participants</p>
        <span><?php echo esc_html($unreadCount); ?> unread</span>
        <span><?php echo esc_html($owner->display_name); ?></span>
    </div>
<?php endforeach; ?>
```

**Problem:** 10 rooms = 30 queries (3 per room)

### ✅ CORRECT - Bulk data fetching
```php
// src/Controllers/MessageController.php
public function renderMessagingUI(string $sourceContext): void {
    $messagingService = static::getContainer()->get(MessagingService::class);
    
    // 1. Get rooms (1 query)
    $rooms = $messagingService->getRoomsForUser($userId, true, $sourceContext);
    
    // 2. Collect all IDs needed
    $roomIds = array_map(fn($room) => $room->getId(), $rooms);
    $ownerIds = array_unique(array_map(fn($room) => $room->getAttribute('owner_id'), $rooms));
    
    // 3. Bulk fetch related data (3 queries total, not N queries)
    $unreadCounts = Message::getUnreadCountsForRooms($roomIds);      // 1 query
    $participantCounts = RoomParticipant::getCountsForRooms($roomIds); // 1 query
    $owners = User::getUsersById($ownerIds);                          // 1 query
    
    // 4. Organize data for easy lookup
    $ownersById = [];
    foreach ($owners as $owner) {
        $ownersById[$owner->ID] = $owner;
    }
    
    // 5. Enrich room objects with pre-fetched data
    foreach ($rooms as $room) {
        $roomId = $room->getId();
        $ownerId = $room->getAttribute('owner_id');
        
        $room->setUnreadCount($unreadCounts[$roomId] ?? 0);
        $room->setParticipantCount($participantCounts[$roomId] ?? 0);
        $room->setOwner($ownersById[$ownerId] ?? null);
    }
    
    // 6. Pass to template - all data preloaded
    $data = ['user_id' => $userId, 'rooms' => $rooms];
    extract($data);
    include $templatePath;
}
```

```php
<!-- Template - just renders pre-loaded data -->
<?php foreach ($rooms as $room) : ?>
    <div>
        <h3><?php echo esc_html($room->getDisplayName()); ?></h3>
        <p><?php echo esc_html($room->getParticipantCount()); ?> participants</p>
        <span><?php echo esc_html($room->getUnreadCount()); ?> unread</span>
        
        <?php $owner = $room->getOwner(); ?>
        <?php if ($owner) : ?>
            <span><?php echo esc_html($owner->display_name); ?></span>
        <?php endif; ?>
    </div>
<?php endforeach; ?>
```

**Result:** 10 rooms = 5 queries total (1 for rooms + 3 bulk + 1 for owners)

### Bulk Fetching Pattern Template

```php
// Step 1: Collect all IDs
$roomIds = array_column($rooms, 'id');  // Or array_map for objects

// Step 2: Bulk fetch
$relatedData = YourModel::getDataForMultipleRooms($roomIds);

// Step 3: Organize by key for O(1) lookup
$dataByRoomId = [];
foreach ($relatedData as $item) {
    $dataByRoomId[$item['room_id']][] = $item;
}

// Step 4: Enrich original objects
foreach ($rooms as $room) {
    $room->setRelatedData($dataByRoomId[$room->getId()] ?? []);
}
```

---

## Plugin URL Handling

### ✅ CORRECT - Centralized constants

```php
// main.php
define('MCCON_PLUGIN_FILE', __FILE__);
define('MCCON_PLUGIN_DIR', plugin_dir_path(__FILE__));
define('MCCON_PLUGIN_URL', plugin_dir_url(__FILE__));
define('MCCON_VERSION', '1.0.0');

// In templates and classes
$css_url = MCCON_PLUGIN_URL . 'assets/css/messaging-ui.css';
$template = MCCON_PLUGIN_DIR . 'views/messaging-ui.php';

// Or use WordPress helper
$js_url = plugins_url('assets/js/messaging-ui.js', MCCON_PLUGIN_FILE);
```

---

## SVG Icon Handling

### ✅ CORRECT - Load plugin-shipped SVGs from files

For plugin-shipped, trusted SVG icons, load them from files instead of inline HTML.

**Benefits:**
- Cleaner templates (less HTML clutter)
- Reusable across multiple templates
- Easier to update icons
- Better version control
- No escaping needed for trusted plugin SVGs

**Implementation:**

```php
// src/functions.php
/**
 * Load and output a plugin-shipped SVG icon.
 *
 * This function is safe to use for plugin-shipped SVGs only.
 * The SVG content is loaded directly without escaping since it's trusted plugin content.
 *
 * @param  string $iconName Icon filename without extension (e.g., 'search', 'menu-dots')
 * @param  string $class    Optional CSS class to add to the SVG
 * @return void
 */
function svg_icon(string $iconName, string $class = ''): void
{
    $iconPath = MCCON_PLUGIN_DIR . 'assets/icons/' . $iconName . '.svg';

    if (!file_exists($iconPath)) {
        // Silently fail in production
        return;
    }

    $svg = file_get_contents($iconPath);

    // If a class is provided, add it to the SVG element
    if (!empty($class) && $svg !== false) {
        $svg = str_replace('<svg ', '<svg class="' . esc_attr($class) . '" ', $svg);
    }

    // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Plugin-shipped SVG, trusted content
    echo $svg;
}
```

**Usage in templates:**

```php
<!-- Simple usage -->
<button type="button" class="menu-button">
    <?php \membercore\connect\svg_icon('menu-dots'); ?>
</button>

<!-- With CSS class -->
<div class="search-box">
    <?php \membercore\connect\svg_icon('search', 'search-icon'); ?>
    <input type="text" placeholder="Search...">
</div>

<!-- Multiple icons -->
<div class="empty-state">
    <?php \membercore\connect\svg_icon('message-large'); ?>
    <h1><?php esc_html_e('Welcome!', 'membercore-connect'); ?></h1>
</div>
```

**SVG file structure:**

```
assets/
  icons/
    search.svg
    menu-dots.svg
    message-large.svg
    new-message.svg
```

**Sample SVG file (assets/icons/search.svg):**

```xml
<svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M9 17C13.4183 17 17 13.4183 17 9C17 4.58172 13.4183 1 9 1C4.58172 1 1 4.58172 1 9C1 13.4183 4.58172 17 9 17Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M19 19L14.65 14.65" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
```

### ❌ WRONG - Inline SVGs in templates

```php
<!-- DON'T DO THIS - clutters template -->
<button type="button">
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M10 11C10.5523 11 11 10.5523 11 10C11 9.44772 10.5523 9 10 9C9.44772 9 9 9.44772 9 10C9 10.5523 9.44772 11 10 11Z" stroke="currentColor" stroke-width="2"/>
        <path d="M16 11C16.5523 11 17 10.5523 17 10C17 9.44772 16.5523 9 16 9C15.4477 9 15 9.44772 15 10C15 10.5523 15.4477 11 16 11Z" stroke="currentColor" stroke-width="2"/>
        <path d="M4 11C4.55228 11 5 10.5523 5 10C5 9.44772 4.55228 9 4 9C3.44772 9 3 9.44772 3 10C3 10.5523 3.44772 11 4 11Z" stroke="currentColor" stroke-width="2"/>
    </svg>
</button>
```

### ⚠️ IMPORTANT - Only for plugin-shipped, trusted SVGs

**This pattern is ONLY safe for:**
- ✅ SVG files shipped with the plugin
- ✅ Icons created/controlled by developers
- ✅ Static, trusted content

**NEVER use this pattern for:**
- ❌ User-uploaded SVGs
- ❌ SVGs from external sources
- ❌ Dynamic SVG content from database
- ❌ Any untrusted SVG content

For untrusted SVGs, use proper sanitization libraries like `safe-svg`.

---

## Complete Template Example

```php
<?php
/**
 * Messaging UI Template
 *
 * Displays messaging interface for users
 *
 * Available variables:
 * @var int   $user_id Current user ID
 * @var array $rooms   Array of Room objects
 */

// Direct access protection
if (!defined('ABSPATH')) {
    exit;
}

// Validate required variables
if (!isset($user_id, $rooms)) {
    esc_html_e('Required data missing.', 'membercore-connect');
    return;
}

// Generate nonce for AJAX
$send_nonce = wp_create_nonce('mccon_send_message');
?>

<div class="mccon-messaging-ui" data-user-id="<?php echo esc_attr($user_id); ?>">
    
    <h2><?php esc_html_e('Messages', 'membercore-connect'); ?></h2>
    
    <?php if (empty($rooms)) : ?>
        <p class="no-rooms">
            <?php esc_html_e('No conversations yet.', 'membercore-connect'); ?>
        </p>
    <?php else : ?>
        
        <ul class="room-list">
            <?php foreach ($rooms as $room) : ?>
                <li class="room-item" data-room-id="<?php echo esc_attr($room->getId()); ?>">
                    
                    <h3><?php echo esc_html($room->getDisplayName()); ?></h3>
                    
                    <?php
                    // Get pre-loaded latest message
                    $latestMessage = $room->getLatestMessage();
                    ?>
                    
                    <?php if (!empty($latestMessage['content'])) : ?>
                        <p class="latest-message">
                            <?php echo esc_html($latestMessage['content']); ?>
                        </p>
                    <?php endif; ?>
                    
                    <?php if (!empty($latestMessage['created']) && is_string($latestMessage['created'])) : ?>
                        <?php
                        $created = strtotime($latestMessage['created']);
                        if ($created !== false) :
                            $now = current_time('timestamp');
                        ?>
                            <span class="time">
                                <?php
                                printf(
                                    esc_html__('%s ago', 'membercore-connect'),
                                    human_time_diff($created, $now)
                                );
                                ?>
                            </span>
                        <?php endif; ?>
                    <?php endif; ?>
                    
                    <?php
                    // Pre-loaded unread count
                    $unreadCount = $room->getUnreadCount();
                    if ($unreadCount > 0) :
                    ?>
                        <span class="badge"><?php echo esc_html($unreadCount); ?></span>
                    <?php endif; ?>
                    
                </li>
            <?php endforeach; ?>
        </ul>
        
    <?php endif; ?>
    
</div>

<script type="text/javascript">
// Pass data to JavaScript
var mcconData = <?php echo wp_json_encode([
    'ajaxUrl' => admin_url('admin-ajax.php'),
    'nonce' => $send_nonce,
    'userId' => $user_id,
    'i18n' => [
        'sendError' => __('Failed to send message.', 'membercore-connect'),
        'loading' => __('Loading...', 'membercore-connect'),
    ],
]); ?>;
</script>
```
