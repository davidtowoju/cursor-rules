import * as path from 'node:path';
import type { CompiledRule } from '../compiler.js';
import type { OutputFile } from './index.js';

/**
 * GitHub Copilot target.
 *
 * Concatenates all rules into `.github/copilot-instructions.md` with a
 * top-level heading. Glob-specific rules get a prose section header.
 */
export function copilotTarget(rules: CompiledRule[], outputDir: string): OutputFile[] {
  const lines: string[] = ['# Copilot Instructions', ''];

  for (let i = 0; i < rules.length; i++) {
    const rule = rules[i];

    if (i > 0) {
      lines.push('', '---', '');
    }

    lines.push(`<!-- Rule: ${rule.meta.id} (priority: ${rule.meta.priority}) -->`);

    if (!rule.meta.alwaysApply && rule.meta.globs && rule.meta.globs.length > 0) {
      const proseHeader = globsToProse(rule.meta.globs);
      lines.push(`## ${proseHeader}`);
      lines.push('');
    }

    lines.push(rule.content);
  }

  lines.push(''); // trailing newline

  const content = lines.join('\n');

  return [{ path: path.join(outputDir, '.github', 'copilot-instructions.md'), content }];
}

/**
 * Convert glob patterns into a human-readable prose heading.
 *
 * Examples:
 *   ["**\/*.php", "**\/*.inc"]  -> "When working with PHP and INC files"
 *   ["**\/*.ts", "**\/*.tsx"]   -> "When working with TS and TSX files"
 *   ["*.json"]                  -> "When working with JSON files"
 */
function globsToProse(globs: string[]): string {
  const extensions: string[] = [];

  for (const g of globs) {
    // Extract the file extension from the glob pattern
    const extMatch = g.match(/\*\.(\w+)$/);
    if (extMatch) {
      extensions.push(extMatch[1].toUpperCase());
    }
  }

  if (extensions.length === 0) {
    return `When working with matched files`;
  }

  const extList = extensions.length === 1
    ? extensions[0]
    : extensions.slice(0, -1).join(', ') + ' and ' + extensions[extensions.length - 1];

  return `When working with ${extList} files`;
}
