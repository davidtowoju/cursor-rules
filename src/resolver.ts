import * as fs from 'node:fs';
import * as path from 'node:path';
import { rulesDir, commandsDir, type Preset } from './config.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type RuleLayer = 'base' | 'framework' | 'plugin' | 'reference' | 'command';

export interface RuleMeta {
  id: string;
  description: string;
  layer: RuleLayer;
  priority: number;
  alwaysApply: boolean;
  globs?: string[];
  tags?: string[];
  overrides?: string[];
  requires?: string[];
}

export interface ParsedRule {
  meta: RuleMeta;
  content: string;    // markdown body (after frontmatter)
  filePath: string;
}

// ---------------------------------------------------------------------------
// YAML frontmatter parser (hand-written, no dependencies)
// ---------------------------------------------------------------------------

/**
 * Parse the YAML frontmatter block from a `.rule.md` file.
 *
 * Supports:
 *  - string scalars:      `key: value`
 *  - boolean scalars:     `key: true`
 *  - numeric scalars:     `key: 42`
 *  - simple arrays:       lines starting with `  - `
 *  - quoted strings:      `key: "value"` or `key: 'value'`
 */
function parseFrontmatter(raw: string): { data: Record<string, unknown>; body: string } {
  const lines = raw.split('\n');

  // The file must start with `---`
  if (lines[0]?.trim() !== '---') {
    throw new Error('File does not start with YAML frontmatter (---)');
  }

  let endIndex = -1;
  for (let i = 1; i < lines.length; i++) {
    if (lines[i]?.trim() === '---') {
      endIndex = i;
      break;
    }
  }

  if (endIndex === -1) {
    throw new Error('Unterminated YAML frontmatter (missing closing ---)');
  }

  const yamlLines = lines.slice(1, endIndex);
  const body = lines.slice(endIndex + 1).join('\n').trim();
  const data: Record<string, unknown> = {};

  let currentKey: string | null = null;
  let currentArray: string[] | null = null;

  function flushArray(): void {
    if (currentKey !== null && currentArray !== null) {
      data[currentKey] = currentArray;
      currentArray = null;
      currentKey = null;
    }
  }

  for (const line of yamlLines) {
    // Blank lines — skip
    if (line.trim() === '') continue;

    // Array item: starts with whitespace + `- `
    const arrayMatch = line.match(/^\s+-\s+(.*)$/);
    if (arrayMatch && currentKey !== null) {
      if (currentArray === null) {
        currentArray = [];
      }
      currentArray.push(unquote(arrayMatch[1].trim()));
      continue;
    }

    // Flush any in-progress array
    flushArray();

    // Key: value pair
    const kvMatch = line.match(/^([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$/);
    if (kvMatch) {
      const key = kvMatch[1];
      const rawValue = kvMatch[2].trim();

      if (rawValue === '' || rawValue === '[]') {
        // Possibly an array that follows on subsequent lines, or empty
        currentKey = key;
        currentArray = rawValue === '[]' ? [] : null;
        // If the value is truly empty and no array items follow, it stays as
        // empty string — the flush at end or next key handles it.
        if (rawValue === '[]') {
          data[key] = [];
          currentKey = null;
          currentArray = null;
        } else {
          // Start collecting potential array items
          currentKey = key;
          currentArray = [];
        }
      } else {
        data[key] = parseScalar(rawValue);
      }
      continue;
    }
  }

  // Flush trailing array
  flushArray();

  return { data, body };
}

function unquote(s: string): string {
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1);
  }
  return s;
}

function parseScalar(raw: string): string | number | boolean {
  const s = unquote(raw);
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  return s;
}

// ---------------------------------------------------------------------------
// Glob matching (simple, handles `*` as one path segment)
// ---------------------------------------------------------------------------

/**
 * Match a rule's relative path (e.g. "base/wordpress") against a layer
 * pattern (e.g. "base/*"). Supports `*` matching a single path segment and
 * `**` matching zero or more segments.
 */
function simpleGlobMatch(pattern: string, value: string): boolean {
  const patternParts = pattern.split('/');
  const valueParts = value.split('/');

  return matchParts(patternParts, 0, valueParts, 0);
}

function matchParts(
  pattern: string[],
  pi: number,
  value: string[],
  vi: number
): boolean {
  while (pi < pattern.length && vi < value.length) {
    const p = pattern[pi];
    if (p === '**') {
      // ** matches zero or more segments
      // Try matching the rest of the pattern at every position
      for (let k = vi; k <= value.length; k++) {
        if (matchParts(pattern, pi + 1, value, k)) return true;
      }
      return false;
    }
    if (p === '*') {
      // * matches exactly one segment
      pi++;
      vi++;
      continue;
    }
    if (p !== value[vi]) return false;
    pi++;
    vi++;
  }

  // Consume trailing ** patterns
  while (pi < pattern.length && pattern[pi] === '**') pi++;

  return pi === pattern.length && vi === value.length;
}

// ---------------------------------------------------------------------------
// File discovery
// ---------------------------------------------------------------------------

/**
 * Recursively find all `.rule.md` files under a directory.
 */
function findRuleFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];

  const results: string[] = [];

  function walk(current: string): void {
    const entries = fs.readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile() && entry.name.endsWith('.rule.md')) {
        results.push(full);
      }
    }
  }

  walk(dir);
  return results;
}

/**
 * Derive a rule ID from its file path relative to a base directory.
 * e.g. `/repo/rules/base/wordpress.rule.md` -> `base/wordpress`
 */
function ruleIdFromPath(filePath: string, baseDir: string): string {
  const rel = path.relative(baseDir, filePath);
  return rel.replace(/\.rule\.md$/, '').replace(/\\/g, '/');
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Parse a single `.rule.md` file into a `ParsedRule`.
 */
export function parseRuleFile(filePath: string, baseDir: string): ParsedRule {
  const raw = fs.readFileSync(filePath, 'utf-8');
  const { data, body } = parseFrontmatter(raw);

  const id = (data.id as string | undefined) ?? ruleIdFromPath(filePath, baseDir);

  const meta: RuleMeta = {
    id,
    description: (data.description as string) ?? '',
    layer: (data.layer as RuleLayer) ?? inferLayer(id),
    priority: (data.priority as number) ?? 100,
    alwaysApply: (data.alwaysApply as boolean) ?? false,
    globs: asStringArray(data.globs),
    tags: asStringArray(data.tags),
    overrides: asStringArray(data.overrides),
    requires: asStringArray(data.requires),
  };

  return { meta, content: body, filePath };
}

function inferLayer(id: string): RuleLayer {
  const first = id.split('/')[0];
  const mapping: Record<string, RuleLayer> = {
    base: 'base',
    frameworks: 'framework',
    plugins: 'plugin',
    reference: 'reference',
    commands: 'command',
  };
  return mapping[first] ?? 'base';
}

function asStringArray(val: unknown): string[] | undefined {
  if (Array.isArray(val)) return val.map(String);
  return undefined;
}

/**
 * Resolve all rules for a given preset.
 *
 * 1. Collect `.rule.md` files matching the preset's layer globs.
 * 2. Include any `commands` and `includeReference` entries.
 * 3. Exclude rules listed in `preset.exclude`.
 * 4. Validate `requires` dependencies.
 * 5. Sort by priority ascending.
 */
export function resolveRules(preset: Preset): ParsedRule[] {
  const rulesRoot = rulesDir();
  const allRuleFiles = findRuleFiles(rulesRoot);

  const matched = new Map<string, ParsedRule>();

  // --- Layer globs ---
  for (const file of allRuleFiles) {
    const relId = ruleIdFromPath(file, rulesRoot);
    for (const pattern of preset.layers) {
      if (simpleGlobMatch(pattern, relId)) {
        if (!matched.has(relId)) {
          matched.set(relId, parseRuleFile(file, rulesRoot));
        }
        break;
      }
    }
  }

  // --- Commands ---
  if (preset.commands) {
    const cmdRoot = commandsDir();
    for (const cmdPattern of preset.commands) {
      const cmdFiles = findRuleFiles(cmdRoot);
      for (const file of cmdFiles) {
        const relId = 'commands/' + ruleIdFromPath(file, cmdRoot);
        if (simpleGlobMatch('commands/' + cmdPattern, relId) || relId.startsWith(cmdPattern + '/') || relId === cmdPattern) {
          if (!matched.has(relId)) {
            matched.set(relId, parseRuleFile(file, cmdRoot));
          }
        }
      }
    }
  }

  // --- Include reference ---
  if (preset.includeReference) {
    for (const refPattern of preset.includeReference) {
      const refFiles = findRuleFiles(path.join(rulesRoot, 'reference'));
      for (const file of refFiles) {
        const relId = 'reference/' + ruleIdFromPath(file, path.join(rulesRoot, 'reference'));
        if (simpleGlobMatch(refPattern, relId) || relId === refPattern) {
          if (!matched.has(relId)) {
            matched.set(relId, parseRuleFile(file, rulesRoot));
          }
        }
      }
    }
  }

  // --- Exclude ---
  const excludeSet = new Set(preset.exclude ?? []);
  for (const id of excludeSet) {
    matched.delete(id);
  }

  const rules = Array.from(matched.values());

  // --- Validate requires ---
  const availableIds = new Set(rules.map((r) => r.meta.id));
  for (const rule of rules) {
    if (rule.meta.requires) {
      for (const dep of rule.meta.requires) {
        if (!availableIds.has(dep)) {
          throw new Error(
            `Rule "${rule.meta.id}" requires "${dep}", but it is not included in preset "${preset.name}".`
          );
        }
      }
    }
  }

  // --- Sort by priority ascending ---
  rules.sort((a, b) => a.meta.priority - b.meta.priority);

  return rules;
}
