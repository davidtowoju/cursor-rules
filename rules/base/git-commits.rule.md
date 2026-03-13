---
id: "base/git-commits"
description: "Conventional Commits specification for consistent, automated-friendly commit messages"
layer: "base"
priority: 140
alwaysApply: true
globs: []
tags:
  - git
  - commits
  - conventions
---

# Git Commit Guidelines

This project follows the [Conventional Commits v1.0.0](https://www.conventionalcommits.org/en/v1.0.0/) specification.

## Commit Message Format

```
<type>[optional scope]: <description>

[optional body]

[optional footer(s)]
```

## Types

- **feat:** A new feature
- **fix:** A bug fix
- **docs:** Documentation only changes
- **style:** Changes that don't affect code meaning (whitespace, formatting, etc.)
- **refactor:** Code change that neither fixes a bug nor adds a feature
- **perf:** Code change that improves performance
- **test:** Adding missing tests or correcting existing tests
- **build:** Changes that affect the build system or dependencies
- **ci:** Changes to CI configuration files and scripts
- **chore:** Other changes that don't modify src or test files

## Scope (Optional)

The scope provides additional context about what part of the codebase changed. Define scopes relevant to your plugin's architecture. Examples:

- **models:** Database models
- **services:** Service classes
- **api:** REST/AJAX endpoints
- **admin:** Admin UI
- **cli:** WP-CLI commands
- **jobs:** Background jobs

## Examples

### Feature with scope
```
feat(api): add bulk export endpoint for user data
```

### Bug fix
```
fix(admin): correct nonce verification for settings save
```

### Breaking change
```
feat(api)!: change participant endpoint response format

BREAKING CHANGE: The /items/{id}/participants endpoint now returns
an array of user objects instead of user IDs.
```

### Multiple changes
```
feat(admin): implement URL-based navigation

- Auto-open first item on page load
- Add item UUID to URL hash (#item=uuid)
- Support deep linking to specific items
```

### Documentation
```
docs: update architecture.md with search functionality
```

### Refactoring
```
refactor(models): simplify display name sync logic
```

## Rules

1. **Always use lowercase** for type and scope
2. **Use imperative mood** in description ("add" not "added" or "adds")
3. **Don't end description with a period**
4. **Keep description under 72 characters**
5. **Add body for complex changes** (explain why, not what)
6. **Reference issues** in footer when applicable (e.g., `Refs: #123`)

## Bad Examples

```
// No type
Updated the admin UI

// Type in wrong case
FEAT: add search

// Not imperative mood
fix: fixed the bug in search

// Too vague
chore: updates

// Period at end
feat: add search feature.
```

## Good Examples

```
feat(admin): add dual search for items and content

fix(admin): correct textarea overflow in input field

refactor(services): extract formatting logic into helper

docs: add search API documentation to architecture.md

test(models): add unit tests for search functionality

chore(deps): update framework dependency to v2.1.0
```

## Why Conventional Commits?

- **Automated changelogs** - Generate CHANGELOG.md automatically
- **Semantic versioning** - Automatically determine version bumps
- **Clear history** - Easy to scan and understand changes
- **Better collaboration** - Team knows what changed at a glance
- **Tooling support** - Works with commitlint, semantic-release, etc.

## Enforcement

This project may use git hooks or CI checks to enforce conventional commit format. Always follow the specification to ensure your commits are accepted.
