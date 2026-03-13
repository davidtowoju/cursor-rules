---
id: "base/security"
description: "WordPress security patterns: sanitization, escaping, nonces, capabilities, and prepared SQL"
layer: "base"
priority: 110
alwaysApply: true
globs:
  - "**/*.php"
tags:
  - security
  - wordpress
  - sanitization
  - escaping
  - nonces
---

# WordPress Security Rules

## Input Sanitization

Treat all external input as untrusted. Reading superglobals is allowed only in entry points (admin post handlers, AJAX callbacks, REST callbacks). Sanitize immediately and store in local variables.

### Sanitization functions by data type

| Data Type | Function |
|-----------|----------|
| Plain text | `sanitize_text_field()` |
| Textarea | `sanitize_textarea_field()` |
| Email | `sanitize_email()` |
| File name | `sanitize_file_name()` |
| HTML class | `sanitize_html_class()` |
| Key/slug | `sanitize_key()` |
| Title | `sanitize_title()` |
| URL | `esc_url_raw()` |
| Integer | `absint()` or `intval()` |
| Rich HTML | `wp_kses_post()` or `wp_kses()` |

### Sanitization pattern
```php
// Always sanitize at the point of input
$room_id = isset($_POST['room_id']) ? absint($_POST['room_id']) : 0;
$content = isset($_POST['content'])
    ? wp_kses_post(wp_unslash($_POST['content']))
    : '';
$email = isset($_POST['email'])
    ? sanitize_email(wp_unslash($_POST['email']))
    : '';
```

Never pass superglobals directly into WordPress functions or SQL.

## Output Escaping (Context Aware)

Every variable printed must be escaped for its context. Never output unescaped translated strings.

### Escaping reference

| Context | Function | Example |
|---------|----------|---------|
| HTML text | `esc_html()` | `<div><?php echo esc_html($name); ?></div>` |
| HTML attribute | `esc_attr()` | `<input value="<?php echo esc_attr($val); ?>">` |
| URL | `esc_url()` | `<a href="<?php echo esc_url($link); ?>">` |
| Translatable text | `esc_html__()` | `<?php echo esc_html__('Send', '{{TEXT_DOMAIN}}'); ?>` |
| Translatable attr | `esc_attr__()` | `<input placeholder="<?php echo esc_attr__('Type...', '{{TEXT_DOMAIN}}'); ?>">` |
| JavaScript | `wp_json_encode()` | `const data = <?php echo wp_json_encode($data); ?>;` |
| JS string | `esc_js()` | For inline JS string contexts |
| Rich HTML | `wp_kses_post()` | Only when user content allows formatting |

### Common escaping patterns
```php
// User display names
<h3><?php echo esc_html($display_name); ?></h3>

// Data attributes
<div
    data-id="<?php echo esc_attr($item_id); ?>"
    data-type="<?php echo esc_attr($item_type); ?>"
>

// URLs
<a href="<?php echo esc_url(admin_url('admin.php?page=settings&id=' . $id)); ?>">
    <?php esc_html_e('View Settings', '{{TEXT_DOMAIN}}'); ?>
</a>

// Rich content (use sparingly)
<div class="content">
    <?php echo wp_kses_post($html_content); ?>
</div>
```

## Nonce Security

Every nonce created MUST have matching server-side verification. Nonce names must match EXACTLY between creation and verification.

**Standardize on `nonce` as the request field name for all AJAX requests.**

### AJAX nonce pattern
```php
// Create nonce via wp_localize_script
wp_localize_script('{{PLUGIN_PREFIX}}-script', '{{PLUGIN_PREFIX}}Data', [
    'ajaxUrl' => admin_url('admin-ajax.php'),
    'nonce'   => wp_create_nonce('{{PLUGIN_PREFIX}}_action_name'),
]);

// JavaScript sends it as 'nonce'
jQuery.ajax({
    url: data.ajaxUrl,
    type: 'POST',
    data: {
        action: '{{PLUGIN_PREFIX}}_action_name',
        nonce: data.nonce,
        // ... other data
    }
});

// Verify in AJAX handler
check_ajax_referer('{{PLUGIN_PREFIX}}_action_name', 'nonce');
```

### Multiple actions pattern
```php
wp_localize_script('{{PLUGIN_PREFIX}}-script', '{{PLUGIN_PREFIX}}Data', [
    'ajaxUrl' => admin_url('admin-ajax.php'),
    'actions' => [
        'send'   => '{{PLUGIN_PREFIX}}_send',
        'fetch'  => '{{PLUGIN_PREFIX}}_fetch',
        'delete' => '{{PLUGIN_PREFIX}}_delete',
    ],
    'nonces' => [
        'send'   => wp_create_nonce('{{PLUGIN_PREFIX}}_send'),
        'fetch'  => wp_create_nonce('{{PLUGIN_PREFIX}}_fetch'),
        'delete' => wp_create_nonce('{{PLUGIN_PREFIX}}_delete'),
    ],
]);
```

### Form nonce pattern
```php
// In form template
<form method="post">
    <?php wp_nonce_field('{{PLUGIN_PREFIX}}_form_action', 'nonce'); ?>
    <!-- form fields -->
</form>

// In form handler
check_admin_referer('{{PLUGIN_PREFIX}}_form_action', 'nonce');
```

Never create nonces that are not verified server-side.

## Capability Checks

Every action that modifies data or accesses restricted information must verify the user has the appropriate capability.

```php
// Check before processing
if (!current_user_can('manage_options')) {
    wp_send_json_error([
        'message' => __('You do not have permission to perform this action.', '{{TEXT_DOMAIN}}')
    ]);
}

// Common capabilities
// 'manage_options'    - Admins only
// 'edit_posts'        - Editors and above
// 'read'              - Logged-in users
// 'upload_files'      - Users who can upload
// Custom capabilities for plugin-specific roles
```

## SQL Prepared Statements

Use `$wpdb->prepare()` for ALL dynamic SQL. Prefer WordPress APIs where possible (options, meta, posts, terms).

```php
global $wpdb;

// Correct - using prepare()
$results = $wpdb->get_results(
    $wpdb->prepare(
        "SELECT * FROM {$wpdb->prefix}custom_table WHERE user_id = %d AND status = %s",
        $user_id,
        $status
    )
);

// Correct - using WordPress APIs instead of raw SQL
$value = get_post_meta($post_id, '_custom_key', true);
update_option('{{PLUGIN_PREFIX}}_setting', $value);
```

Never interpolate variables directly into SQL strings.

## Form Security Pattern (Complete)

Every form must have: nonce field, server-side verification, capability checks, input sanitization, and proper JSON responses for AJAX.

```php
// Template: form with all security elements
<form method="post" id="{{PLUGIN_PREFIX}}-form">
    <?php wp_nonce_field('{{PLUGIN_PREFIX}}_save', 'nonce'); ?>

    <input type="hidden" name="action" value="{{PLUGIN_PREFIX}}_save">

    <textarea
        name="content"
        placeholder="<?php esc_attr_e('Enter content...', '{{TEXT_DOMAIN}}'); ?>"
        required
    ></textarea>

    <button type="submit" class="button button-primary">
        <?php esc_html_e('Save', '{{TEXT_DOMAIN}}'); ?>
    </button>
</form>
```

```php
// Handler: complete AJAX handler pattern
public function handleSave(): void {
    // 1. Verify nonce
    check_ajax_referer('{{PLUGIN_PREFIX}}_save', 'nonce');

    // 2. Check capability
    if (!current_user_can('read')) {
        wp_send_json_error([
            'message' => __('You do not have permission.', '{{TEXT_DOMAIN}}')
        ]);
    }

    // 3. Sanitize input
    $content = isset($_POST['content'])
        ? wp_kses_post(wp_unslash($_POST['content']))
        : '';

    // 4. Validate
    if (empty($content)) {
        wp_send_json_error([
            'message' => __('Content cannot be empty.', '{{TEXT_DOMAIN}}')
        ]);
    }

    // 5. Business logic
    try {
        $result = $this->service->save($content);

        // 6. Return success
        wp_send_json_success([
            'message' => __('Saved successfully.', '{{TEXT_DOMAIN}}'),
            'data'    => $result,
        ]);
    } catch (\Exception $e) {
        wp_send_json_error([
            'message' => __('Failed to save.', '{{TEXT_DOMAIN}}'),
            'error'   => $e->getMessage(),
        ]);
    }
}
```
