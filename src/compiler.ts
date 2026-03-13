import type { Preset } from './config.js';
import type { ParsedRule } from './resolver.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface CompiledRule {
  meta: ParsedRule['meta'];
  content: string;
  filePath: string;
}

// ---------------------------------------------------------------------------
// Variable substitution
// ---------------------------------------------------------------------------

/**
 * Replace `{{VARIABLE_NAME}}` placeholders in text using the preset's
 * variables map. Unknown placeholders are left as-is.
 */
function substituteVariables(text: string, variables: Record<string, string>): string {
  return text.replace(/\{\{([A-Z_][A-Z0-9_]*)\}\}/g, (_match, name: string) => {
    return variables[name] ?? `{{${name}}}`;
  });
}

// ---------------------------------------------------------------------------
// Override resolution
// ---------------------------------------------------------------------------

/**
 * Process the `overrides` declarations: if rule A declares
 * `overrides: ["base/wordpress"]`, then rule A replaces `base/wordpress`
 * entirely — the overridden rule is removed from the list.
 */
function applyOverrides(rules: ParsedRule[]): ParsedRule[] {
  // Collect all IDs that are overridden by another rule
  const overriddenIds = new Set<string>();

  for (const rule of rules) {
    if (rule.meta.overrides) {
      for (const target of rule.meta.overrides) {
        overriddenIds.add(target);
      }
    }
  }

  // Remove overridden rules
  return rules.filter((r) => !overriddenIds.has(r.meta.id));
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Take the resolved (sorted) rules and a preset, then:
 * 1. Apply overrides (remove rules that have been overridden).
 * 2. Substitute preset variables in rule content.
 *
 * Returns compiled rules ready for a target formatter.
 */
export function compileRules(rules: ParsedRule[], preset: Preset): CompiledRule[] {
  const afterOverrides = applyOverrides(rules);

  return afterOverrides.map((rule) => ({
    meta: rule.meta,
    content: substituteVariables(rule.content, preset.variables),
    filePath: rule.filePath,
  }));
}
