---
id: "reference/10up-security"
description: "10up site security best practices — hardening, access control, API keys"
layer: "reference"
priority: 540
alwaysApply: true
tags:
  - "reference"
  - "security"
---

# 10up Site Security Best Practices

Curated from 10up Engineering Best Practices.

---

## Authentication and Access

- **Enforce strong passwords.** WordPress does not enforce this by default. Use a plugin or custom solution. Prefer randomly generated passwords from a password manager.
- **Require MFA for admin accounts.** Multi-factor authentication prevents compromise when a password is exposed. Avoid SMS-based MFA (vulnerable to SIM hijacking).
- **Never use `admin` as a username.** Easily guessable usernames make brute-force attacks trivial.

## WordPress Hardening

- **Always set `DISALLOW_FILE_MODS` to `true`.** Prevents plugin/theme edits from the admin. Code changes should go through version control. Also blocks attackers with admin access from uploading malicious plugins.

```php
define( 'DISALLOW_FILE_MODS', true );
```

- **Remove unused plugins and themes.** Inactive code is still an attack vector. Regularly audit and remove anything not in use.
- **Keep WordPress updated.** Install minor/security updates as soon as possible. Bad actors actively scan for known vulnerabilities after patches are released.
- **Regularly scan for vulnerable packages.** Use tools like WPVulnDB to audit plugins and themes against known vulnerabilities.

## HTTP and Network Security

- **Set X-Frame-Options to SAMEORIGIN.** Protects against clickjacking attacks.
- **Disable XML-RPC.** It can be exploited for brute-force or DDoS attacks. Use the REST API instead.

## User Enumeration

- **Disable or restrict user enumeration.** WordPress exposes user data via the REST API (`/wp-json/wp/v2/users`). This can reveal usernames for brute-force attempts or email addresses for phishing. Restrict or disable this endpoint for unauthenticated users.

## API Key Management

- **Never store API keys in source code.** Store them in `wp-config.php` as constants or in the `wp_options` table.
- This prevents keys from being committed to version control.
- Makes keys easier to find during security audits and rotation.

```php
// In wp-config.php
define( 'MY_SERVICE_API_KEY', 'your-key-here' );
```
