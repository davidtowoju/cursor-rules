import type { CompiledRule } from '../compiler.js';
import { cursorTarget } from './cursor.js';
import { claudeTarget } from './claude.js';
import { copilotTarget } from './copilot.js';
import { windsurfTarget } from './windsurf.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** A file to be written to disk by the CLI. */
export interface OutputFile {
  path: string;
  content: string;
}

/** A target function transforms compiled rules into one or more output files. */
export type TargetFn = (rules: CompiledRule[], outputDir: string) => OutputFile[];

// ---------------------------------------------------------------------------
// Target registry
// ---------------------------------------------------------------------------

export const targets: Record<string, TargetFn> = {
  cursor: cursorTarget,
  claude: claudeTarget,
  copilot: copilotTarget,
  windsurf: windsurfTarget,
};
