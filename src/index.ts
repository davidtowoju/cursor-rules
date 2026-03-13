#!/usr/bin/env node

import * as path from 'node:path';
import * as fs from 'node:fs';
import { loadPreset, listPresets } from './config.js';
import { resolveRules } from './resolver.js';
import { compileRules } from './compiler.js';
import { targets } from './targets/index.js';

// ---------------------------------------------------------------------------
// Argument parsing (Node built-ins only)
// ---------------------------------------------------------------------------

interface CliArgs {
  command: 'build' | 'list' | 'validate';
  preset?: string;
  target?: string;
  output?: string;
  dryRun: boolean;
  verbose: boolean;
}

function usage(): never {
  const msg = `
caseproof-rules — compile modular .rule.md files into IDE-specific formats

Usage:
  caseproof-rules build --preset <name> --target <ide> --output <path> [--dry-run] [--verbose]
  caseproof-rules list
  caseproof-rules validate [--preset <name>] [--verbose]

Targets: ${Object.keys(targets).join(', ')}, all

Options:
  --preset   Name of the preset (from presets/ directory)
  --target   IDE target (cursor, claude, copilot, windsurf)
  --output   Output directory path
  --dry-run  Show what would be written without writing
  --verbose  Print detailed information
`.trim();

  console.log(msg);
  process.exit(1);
}

function parseArgs(argv: string[]): CliArgs {
  const args = argv.slice(2); // strip node + script path

  if (args.length === 0) {
    usage();
  }

  const command = args[0] as CliArgs['command'];
  if (!['build', 'list', 'validate'].includes(command)) {
    console.error(`Unknown command: ${command}`);
    usage();
  }

  let preset: string | undefined;
  let target: string | undefined;
  let output: string | undefined;
  let dryRun = false;
  let verbose = false;

  for (let i = 1; i < args.length; i++) {
    switch (args[i]) {
      case '--preset':
        preset = args[++i];
        break;
      case '--target':
        target = args[++i];
        break;
      case '--output':
        output = args[++i];
        break;
      case '--dry-run':
        dryRun = true;
        break;
      case '--verbose':
        verbose = true;
        break;
      default:
        console.error(`Unknown option: ${args[i]}`);
        usage();
    }
  }

  return { command, preset, target, output, dryRun, verbose };
}

// ---------------------------------------------------------------------------
// Commands
// ---------------------------------------------------------------------------

function cmdList(): void {
  const presets = listPresets();
  if (presets.length === 0) {
    console.log('No presets found in presets/ directory.');
    return;
  }
  console.log('Available presets:\n');
  for (const p of presets) {
    console.log(`  ${p.name}  — ${p.description}`);
  }
}

function cmdValidate(args: CliArgs): void {
  const presetNames = args.preset
    ? [args.preset]
    : listPresets().map((p) => p.name);

  let hasErrors = false;

  for (const name of presetNames) {
    if (args.verbose) console.log(`\nValidating preset: ${name}`);

    const preset = loadPreset(name);
    if (!preset) {
      console.error(`  ERROR: Preset "${name}" not found.`);
      hasErrors = true;
      continue;
    }

    try {
      const rules = resolveRules(preset);
      if (args.verbose) {
        console.log(`  Resolved ${rules.length} rule(s).`);
        for (const r of rules) {
          console.log(`    [${r.meta.priority}] ${r.meta.id} — ${r.meta.description}`);
        }
      }
      console.log(`  Preset "${name}": OK (${rules.length} rules)`);
    } catch (err) {
      console.error(`  ERROR in preset "${name}": ${(err as Error).message}`);
      hasErrors = true;
    }
  }

  if (hasErrors) {
    process.exit(1);
  }
}

function cmdBuild(args: CliArgs): void {
  if (!args.preset) {
    console.error('--preset is required for build');
    usage();
  }
  if (!args.target) {
    console.error('--target is required for build');
    usage();
  }
  if (!args.output) {
    console.error('--output is required for build');
    usage();
  }

  const targetNames = args.target === 'all'
    ? Object.keys(targets)
    : [args.target];

  for (const tName of targetNames) {
    const targetFn = targets[tName];
    if (!targetFn) {
      console.error(`Unknown target "${tName}". Available: ${Object.keys(targets).join(', ')}, all`);
      process.exit(1);
    }
  }

  const preset = loadPreset(args.preset);
  if (!preset) {
    console.error(`Preset "${args.preset}" not found.`);
    process.exit(1);
  }

  if (args.verbose) {
    console.log(`Preset: ${preset.name}`);
    console.log(`Target: ${targetNames.join(', ')}`);
    console.log(`Output: ${args.output}`);
  }

  const rules = resolveRules(preset);
  if (args.verbose) {
    console.log(`Resolved ${rules.length} rule(s):`);
    for (const r of rules) {
      console.log(`  [${r.meta.priority}] ${r.meta.id}`);
    }
  }

  const compiled = compileRules(rules, preset);
  if (args.verbose) {
    console.log(`Compiled ${compiled.length} rule(s) after overrides.`);
  }

  const outputDir = path.resolve(args.output);
  let totalFiles = 0;

  for (const tName of targetNames) {
    const targetFn = targets[tName];
    const files = targetFn(compiled, outputDir);

    if (args.dryRun) {
      console.log(`\n[dry-run] ${tName}: Would write:`);
      for (const f of files) {
        console.log(`  ${f.path}  (${f.content.length} bytes)`);
      }
      continue;
    }

    for (const f of files) {
      const dir = path.dirname(f.path);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(f.path, f.content, 'utf-8');
      if (args.verbose) {
        console.log(`  [${tName}] Wrote: ${f.path}`);
      }
    }
    totalFiles += files.length;
  }

  if (!args.dryRun) {
    console.log(`Done. Wrote ${totalFiles} file(s) to ${outputDir}`);
  }
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

function main(): void {
  const args = parseArgs(process.argv);

  switch (args.command) {
    case 'list':
      cmdList();
      break;
    case 'validate':
      cmdValidate(args);
      break;
    case 'build':
      cmdBuild(args);
      break;
  }
}

main();
