import * as path from 'node:path';
import type { CompiledRule } from '../compiler.js';
import type { OutputFile } from './index.js';

/**
 * Cursor IDE target.
 *
 * Each rule becomes a separate `.mdc` file inside `<output>/.cursor/rules/`.
 * The filename uses the rule ID with `/` replaced by `--`.
 *
 * Cursor frontmatter format:
 * ```
 * ---
 * alwaysApply: true
 * description: "rule description here"
 * globs:
 *   - "**\/*.php"
 * ---
 * ```
 *
 * `globs` is only included when `alwaysApply` is false.
 */
export function cursorTarget(rules: CompiledRule[], outputDir: string): OutputFile[] {
  const rulesDir = path.join(outputDir, '.cursor', 'rules');
  const files: OutputFile[] = [];

  for (const rule of rules) {
    const filename = rule.meta.id.replace(/\//g, '--') + '.mdc';
    const filePath = path.join(rulesDir, filename);

    const frontmatterLines: string[] = ['---'];

    frontmatterLines.push(`alwaysApply: ${rule.meta.alwaysApply}`);
    frontmatterLines.push(`description: "${escapeQuotes(rule.meta.description)}"`);

    if (!rule.meta.alwaysApply && rule.meta.globs && rule.meta.globs.length > 0) {
      frontmatterLines.push('globs:');
      for (const glob of rule.meta.globs) {
        frontmatterLines.push(`  - "${escapeQuotes(glob)}"`);
      }
    }

    frontmatterLines.push('---');

    const content = frontmatterLines.join('\n') + '\n\n' + rule.content + '\n';

    files.push({ path: filePath, content });
  }

  return files;
}

function escapeQuotes(s: string): string {
  return s.replace(/"/g, '\\"');
}
