# Caseproof AI Rules

Universal, IDE-agnostic AI coding rules for Caseproof WordPress plugins.

Write rules once as modular `.rule.md` files, compile them for any AI coding assistant.

## Supported IDEs

| Target | Output |
|--------|--------|
| **Cursor** | `.cursor/rules/*.mdc` (one file per rule) |
| **Claude Code** | `CLAUDE.md` (single file) |
| **GitHub Copilot** | `.github/copilot-instructions.md` |
| **Windsurf** | `.windsurfrules` |

## Quick Start

```bash
# Clone and install
git clone git@github.com:caseproof/ai-rules.git caseproof-rules
cd caseproof-rules
npm install && npm run build

# List available presets
node dist/index.js list

# Build rules for your IDE
node dist/index.js build --preset membercore-connect --target cursor --output ../membercore-connect
node dist/index.js build --preset membercore-connect --target claude --output ../membercore-connect

# Build all targets at once
node dist/index.js build --preset membercore-connect --target all --output ../membercore-connect

# Preview without writing files
node dist/index.js build --preset membercore-connect --target cursor --output ../membercore-connect --dry-run

# Validate all presets and rules
node dist/index.js validate
```

## Architecture

### Rule Layers

Rules are stacked in priority order. Higher layers can override lower ones.

```
Priority 100-199  →  rules/base/              (Universal WordPress)
Priority 200-299  →  rules/frameworks/         (Ground Level, etc.)
Priority 300-399  →  rules/plugins/            (Plugin-specific)
Priority 400-499  →  commands/                 (Guardrails)
```

### Rule Format

Each `.rule.md` file is plain Markdown with YAML frontmatter:

```markdown
---
id: "base/security"
description: "WordPress security guardrails"
layer: "base"
priority: 110
alwaysApply: true
globs:
  - "**/*.php"
tags:
  - "security"
---

# Security Requirements

Content here...
```

### Template Variables

Base rules use `{{VARIABLE}}` placeholders that get substituted from the preset config:

| Variable | Example |
|----------|---------|
| `{{TEXT_DOMAIN}}` | `membercore-connect` |
| `{{PLUGIN_PREFIX}}` | `mccon` |
| `{{PLUGIN_CONSTANT_PREFIX}}` | `MCCON` |
| `{{TABLE_PREFIX}}` | `mccon_` |
| `{{PLUGIN_NAME}}` | `membercore-connect` |

### Presets

Presets define which layers to include and what variables to substitute:

```json
{
  "name": "membercore-connect",
  "variables": {
    "TEXT_DOMAIN": "membercore-connect",
    "PLUGIN_PREFIX": "mccon"
  },
  "layers": [
    "base/*",
    "frameworks/ground-level/*",
    "plugins/membercore-connect/*"
  ],
  "commands": ["commands/rail"]
}
```

## Adding a New Plugin

1. Create `presets/my-plugin.json` with your plugin's variables and layers
2. Optionally add plugin-specific rules in `rules/plugins/my-plugin/`
3. Run `node dist/index.js build --preset my-plugin --target cursor --output ../my-plugin`

## Adding a New Rule

1. Create a `.rule.md` file in the appropriate layer directory
2. Add YAML frontmatter with `id`, `layer`, `priority`, etc.
3. Use `{{VARIABLE}}` placeholders for plugin-specific values
4. Run `node dist/index.js validate` to verify

## Project Structure

```
caseproof-rules/
├── rules/
│   ├── base/                    # Universal WordPress rules
│   ├── frameworks/ground-level/ # Ground Level framework rules
│   ├── plugins/                 # Plugin-specific rules
│   └── reference/               # Optional deep-dive material
├── commands/                    # Guardrail commands
├── presets/                     # Named layer combinations
└── src/                         # CLI build tool (TypeScript)
```
