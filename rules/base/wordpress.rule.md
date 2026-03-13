---
id: "base/wordpress"
description: "Core WordPress plugin coding standards, conventions, and security guardrails"
layer: "base"
priority: 100
alwaysApply: true
globs:
  - "**/*.php"
tags:
  - wordpress
  - coding-standards
  - php
---

# WordPress Plugin Project Rules

## Core behavior
- Use only real WordPress APIs, hooks, filters, globals, and conventions.
- Never invent hook names, action names, filter names, or WordPress functions.
- Prefer existing plugin patterns over new abstractions.
- Make the smallest change that solves the problem.
- Do not refactor or rename things unless explicitly requested.

## Coding standards
- Follow WordPress PHP Coding Standards.
- Keep code readable and consistent with the plugin.
- Avoid clever code. Prefer simple, standard WordPress patterns.

## Internationalization
**Always use the plugin text domain `{{TEXT_DOMAIN}}` for all translations.**
- Never use `plugin-slug`, `textdomain`, or other generic domains.
- Use `esc_html__()`, `esc_attr__()`, `esc_html_e()`, `esc_attr_e()` with `{{TEXT_DOMAIN}}`.

## Security requirements (always)
- Treat all external input as untrusted.
- Reading superglobals is allowed only in entry points
  (admin post handlers, AJAX callbacks, REST callbacks).
  Sanitize immediately and store in local variables.
- Never pass superglobals directly into WordPress functions or SQL.

### Output escaping (context aware)
- Escape based on output context.
- For **translatable strings**, use:
  - HTML text: `esc_html__('Text', '{{TEXT_DOMAIN}}')`
  - Attributes: `esc_attr__('Text', '{{TEXT_DOMAIN}}')`
- For **non-translatable dynamic output**, use:
  - HTML text: `esc_html()`
  - Attributes: `esc_attr()`
- URLs: `esc_url()`
- JS strings when needed: `esc_js()`
- Allowed HTML only when required: `wp_kses_post()` or `wp_kses()`

## Permissions and actions
- For admin, AJAX, REST, and form actions:
  - Require nonce verification using `check_admin_referer()` or `check_ajax_referer()`
  - Require capability checks using `current_user_can()`

## Database
- Use `$wpdb->prepare()` for all dynamic SQL.
- Prefer WordPress APIs where possible (options, meta, posts, terms).

## Files and uploads
- Use WordPress helpers like `wp_handle_upload()`.
- Validate file types and sizes.

## Secrets
- Never hardcode secrets.
- Never print or log secrets.
- Never store secrets in code.

## Scripts and styles
- Do not print `<script>` or `<style>` tags manually.
- Use `wp_enqueue_script()` and `wp_enqueue_style()`.
- Pass data to JS using `wp_localize_script()` or `wp_add_inline_script()`.

## AJAX and REST responses
- For AJAX responses, use `wp_send_json_success()` or `wp_send_json_error()`.
- For REST endpoints, return `WP_REST_Response` with proper status codes.
- Do not `echo` output and `die` unless absolutely required.

## Data and behavior safety
- Do not change database schema or migrate data unless explicitly asked.
- Do not change user roles or capabilities unless explicitly asked.
- Be careful with caching and transients; ensure proper invalidation.

## Output format for edits
When making changes:
- Start with a short plan (max 3 steps).
- Provide a clear diff or exact code blocks per file.
- List verification steps.
- Call out any security-sensitive areas touched.

## Self review checklist (must do)
After writing code, confirm:
- Nonce present where needed
- Capability checks present where needed
- Input sanitized
- Output escaped with correct function
- SQL prepared
- Scripts/styles enqueued properly
- AJAX/REST responses handled correctly
- No invented hooks or APIs
- Text domain is `{{TEXT_DOMAIN}}`
