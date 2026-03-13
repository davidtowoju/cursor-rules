---
id: "commands/rail"
description: "Guardrail — restrict all changes to the current plugin, treat everything else as read-only"
layer: "command"
priority: 400
alwaysApply: true
globs: []
tags:
  - guardrail
  - safety
---

# Rail — Plugin Boundary Guardrail

- Files outside `{{PLUGIN_NAME}}` are strictly read-only.
- Never modify, refactor, or propose changes to files outside this plugin.
- If an issue involves another plugin or WordPress core, explain the issue only.
- All code changes must be limited to `{{PLUGIN_NAME}}`.
