import * as path from 'node:path';
import type { CompiledRule } from '../compiler.js';
import type { OutputFile } from './index.js';

/**
 * Windsurf target.
 *
 * Concatenates all rules into `.windsurfrules` at the output root.
 * Same structure as Claude (header comments, glob annotations, `---` separators).
 */
export function windsurfTarget(rules: CompiledRule[], outputDir: string): OutputFile[] {
  const sections: string[] = [];

  for (const rule of rules) {
    const lines: string[] = [];

    lines.push(`<!-- Rule: ${rule.meta.id} (priority: ${rule.meta.priority}) -->`);

    if (!rule.meta.alwaysApply && rule.meta.globs && rule.meta.globs.length > 0) {
      const globList = rule.meta.globs.map((g) => `\`${g}\``).join(', ');
      lines.push(`> **Applies to:** ${globList}`);
      lines.push('');
    }

    lines.push(rule.content);

    sections.push(lines.join('\n'));
  }

  const content = sections.join('\n\n---\n\n') + '\n';

  return [{ path: path.join(outputDir, '.windsurfrules'), content }];
}
