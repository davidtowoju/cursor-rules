import * as fs from 'node:fs';
import * as path from 'node:path';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface Preset {
  name: string;
  description: string;
  variables: Record<string, string>;
  layers: string[];              // glob patterns like "base/*", "frameworks/ground-level/*"
  commands?: string[];           // e.g. ["commands/rail"]
  includeReference?: string[];   // e.g. ["reference/10up-php"]
  exclude?: string[];            // rule IDs to exclude
}

// ---------------------------------------------------------------------------
// Paths
// ---------------------------------------------------------------------------

/** Root of the rules repository (parent of `src/`). */
function repoRoot(): string {
  // When compiled, __dirname is <repo>/dist — go one level up.
  // When running from source via ts-node, __dirname is <repo>/src — also one level up.
  return path.resolve(__dirname, '..');
}

export function presetsDir(): string {
  return path.join(repoRoot(), 'presets');
}

export function rulesDir(): string {
  return path.join(repoRoot(), 'rules');
}

export function commandsDir(): string {
  return path.join(repoRoot(), 'commands');
}

// ---------------------------------------------------------------------------
// Preset loading
// ---------------------------------------------------------------------------

/**
 * Load a single preset by name. Returns `null` if the preset file does not
 * exist.
 */
export function loadPreset(name: string): Preset | null {
  const file = path.join(presetsDir(), `${name}.json`);
  if (!fs.existsSync(file)) {
    return null;
  }

  const raw = fs.readFileSync(file, 'utf-8');
  const data = JSON.parse(raw) as Partial<Preset>;

  // Validate required fields
  if (!data.name || !data.layers || !Array.isArray(data.layers)) {
    throw new Error(
      `Invalid preset "${name}": must have at least "name" and "layers".`
    );
  }

  return {
    name: data.name,
    description: data.description ?? '',
    variables: data.variables ?? {},
    layers: data.layers,
    commands: data.commands,
    includeReference: data.includeReference,
    exclude: data.exclude,
  };
}

/**
 * Return a summary of every preset found in the presets/ directory.
 */
export function listPresets(): Array<{ name: string; description: string }> {
  const dir = presetsDir();
  if (!fs.existsSync(dir)) {
    return [];
  }

  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
  const results: Array<{ name: string; description: string }> = [];

  for (const file of files) {
    try {
      const raw = fs.readFileSync(path.join(dir, file), 'utf-8');
      const data = JSON.parse(raw) as Partial<Preset>;
      results.push({
        name: data.name ?? path.basename(file, '.json'),
        description: data.description ?? '',
      });
    } catch {
      // Skip malformed preset files
    }
  }

  return results;
}
