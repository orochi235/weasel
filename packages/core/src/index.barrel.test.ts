import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import * as Barrel from './index';
import * as Ops from './import-shims/ops';
import { SHAPE_KINDS, shapeKindsWhere } from './core/shapeKinds';

const ROOT = __dirname;

function walkTs(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      out.push(...walkTs(full));
    } else if (entry.endsWith('.ts') && !entry.endsWith('.test.ts') && !entry.endsWith('.d.ts')) {
      out.push(full);
    }
  }
  return out;
}

function findExportedNames(files: string[], pattern: RegExp): Set<string> {
  const names = new Set<string>();
  for (const file of files) {
    const src = readFileSync(file, 'utf8');
    for (const match of src.matchAll(pattern)) {
      names.add(match[1]);
    }
  }
  return names;
}

describe('kit barrel parity', () => {
  it('exports every create*Op factory from src/core/ops/ on the ops entry, by its short name, and not on the barrel', () => {
    const opFiles = walkTs(join(ROOT, 'core', 'ops'));
    // `export function createFooOp(...)` or `export const createFooOp = ...`
    const factories = findExportedNames(
      opFiles,
      /^export\s+(?:function|const)\s+(create[A-Z][A-Za-z0-9_]*Op)\b/gm,
    );

    expect(factories.size).toBeGreaterThan(0);
    const missing: string[] = [];
    const onBarrel: string[] = [];
    for (const name of factories) {
      const short = name[6]!.toLowerCase() + name.slice(7, -2);
      if (typeof (Ops as Record<string, unknown>)[short] !== 'function') missing.push(name);
      if (name in Barrel) onBarrel.push(name);
    }
    expect(missing, `Op factories defined in src/core/ops/ but not exported by @weasel-js/core/ops: ${missing.join(', ')}`).toEqual([]);
    expect(onBarrel, `Op factories still on the main entry: ${onBarrel.join(', ')}`).toEqual([]);
  });

  // The Bundle Inspector (`apps/draw/src/dev/registryData.ts`) reads the
  // kit-exported tuple rather than mirroring the union, so the barrel has to
  // keep shipping it.
  it('exports KIT_SHAPE_KINDS as derived from the shape-kind table', () => {
    const kinds = (Barrel as Record<string, unknown>).KIT_SHAPE_KINDS;
    expect(Array.isArray(kinds), 'KIT_SHAPE_KINDS must be exported as an array').toBe(true);
    // `BuiltinShapeToolId` is `keyof`-derived from the same table, so the
    // union can no longer drift from the tuple; what's left to check is that
    // the barrel ships the derivation rather than a copy of it.
    expect(kinds).toEqual(shapeKindsWhere(SHAPE_KINDS, 'tool'));
  });

  // `defaultNodeRouting` is now derived from `KIT_SHAPE_KINDS` via `.map` in the
  // same (canvas) layer, so it's in lockstep by construction — no cross-layer
  // parity test needed (the two no longer straddle a boundary).

  // Names, and the editing presets, live in `@weasel-js/editing`; the view presets are on
  // `@weasel-js/core/presets`, and the root barrel ships nothing that resolves a name.
  it('exports describePresets, and no presets or preset names', () => {
    for (const gone of [
      'SCENE_CANVAS_FEATURES', 'FEATURE_ACTION_IDS', 'FEATURE_PRESETS', 'namedFeatures', 'LeanSceneCanvas', 'viewPreset',
      'viewToolsPreset',
    ]) {
      expect(gone in Barrel, gone).toBe(false);
    }
    expect(Barrel.describePresets).toBeTypeOf('function');
  });

  // A consumer catching what a public call throws needs the class for `instanceof`, so every
  // error class core declares is on the main entry.
  it('exports every error class core declares', () => {
    const src = walkTs(ROOT).filter((f) => !f.includes('/test-hook/') && !f.includes('/testing/'));
    const errors = findExportedNames(src, /^export\s+class\s+([A-Za-z0-9_]+)\s+extends\s+\w*Error\b/gm);
    expect(errors.size).toBeGreaterThan(0);
    const missing = [...errors].filter((name) => !(name in Barrel));
    expect(missing, `error classes not on @weasel-js/core: ${missing.join(', ')}`).toEqual([]);
  });
});

// Checked by the typecheck, not at runtime: a consumer can annotate a
// postProcess hook and a pose-override helper from the barrel's types alone.
type Cfg = Barrel.SceneSlotConfig<{ id: string }, unknown>;
const hook: NonNullable<Cfg['postProcess']> = (
  cmds: Barrel.DrawCommand[],
  _view: Barrel.View,
  _dims: Barrel.Dims,
) => cmds;
void hook;
type Pose = { x: number; y: number; width: number; height: number };
const bump = (
  overrides: Barrel.PoseOverrides<Pose>,
  id: Barrel.NodeId,
  entry: Barrel.PoseOverride<Pose>,
) => {
  overrides.set(id, entry);
  overrides.commit();
};
void bump;

describe('registry-unification exports (ActiveToolContext)', () => {
  it('exposes the ActiveToolContext value exports on the main barrel', () => {
    expect(Barrel.ActiveToolContextProvider).toBeDefined();
    expect(Barrel.useActiveToolContext).toBeDefined();
  });
});

describe('registry-unification exports (DepRegistry + dispatcher)', () => {
  it('exposes the DepRegistry and dispatcher value exports on the main barrel', () => {
    expect(Barrel.DepRegistryProvider).toBeDefined();
    expect(Barrel.useDepRegistry).toBeDefined();
    expect(Barrel.useDepSource).toBeDefined();
    expect(Barrel.useGestureDispatcher).toBeDefined();
    expect(Barrel.createDispatcher).toBeDefined();
    expect(Barrel.defaultCommitAdapter).toBeDefined();
  });
});

describe('adapter wirings on the barrel', () => {
  // A flat item list is `useScene({ items })`, so the scene's adapter is the only wiring.
  it('ships the scene adapter and no array adapter', () => {
    const b = Barrel as Record<string, unknown>;
    expect(typeof b.sceneToAdapter).toBe('function');
    expect(typeof b.useSceneAdapter).toBe('function');
    expect(b.arrayAdapter).toBeUndefined();
    expect(b.useArrayAdapter).toBeUndefined();
  });
});

describe('camera animation barrel surface', () => {
  it('exports the camera runner and its interpolator', () => {
    const b = Barrel as Record<string, unknown>;
    expect(typeof b.useViewAnimation).toBe('function');
    expect(typeof b.interpolateView).toBe('function');
    expect(b.VIEW_ANIMATION_KEY).toBe('view');
  });
});

describe('draw command exports', () => {
  const barrelSrc = (name: string) => readFileSync(join(ROOT, name), 'utf8');

  /**
   * Every `*DrawCommand` the renderer barrel names must be nameable from the
   * main barrel too. `src/barrel/` re-exports the renderer by name rather
   * than with a star, so adding a variant there and stopping reaches only
   * consumers importing the `/renderer` subpath — which is how
   * `SpritesDrawCommand` shipped in 1.4.1 unreachable from `@weasel-js/core`.
   */
  it('names every DrawCommand variant on the main barrel', () => {
    const variantsIn = (src: string) =>
      new Set([...src.matchAll(/\b(\w+DrawCommand)\b/g)].map((m) => m[1]));
    const fromRenderer = variantsIn(barrelSrc('../../renderer/src/index.ts'));
    const fromMain = variantsIn(readdirSync(join(ROOT, 'barrel')).map((f) => barrelSrc(`barrel/${f}`)).join('\n'));
    expect(fromRenderer.size).toBeGreaterThan(4);
    expect([...fromRenderer].filter((n) => !fromMain.has(n))).toEqual([]);
  });

  it('exports the constant a consumer needs to pack a sprite run', () => {
    expect(Barrel.SPRITE_STRIDE).toBe(9);
  });
});

// The view guide says everything on its page comes from `@weasel-js/core`, so every function and constant it
// names is an export of the entry. scripts/check-doc-imports.mjs reads only import statements, so a table row
// naming a function the barrel dropped passes it.
describe('the view guide page', () => {
  /** Named on the page but not the entry's: a canvas handle's methods and a `viewport` option's callback. */
  const NOT_ENTRY_EXPORTS = new Set(['clientToWorld', 'getView', 'setView', 'subscribeView', 'recenter']);

  it('names only exports of the entry', () => {
    const page = readFileSync(join(ROOT, '../../../docs/guide/content/reference/04-drawing/07-the-view.md'), 'utf8');
    const calls = [...page.matchAll(/`([a-z][A-Za-z0-9]*)\(/g)].map((m) => m[1]!);
    const constants = [...page.matchAll(/`([A-Z][A-Z0-9_]{2,})`/g)].map((m) => m[1]!);
    const names = new Set([...calls, ...constants].filter((n) => !NOT_ENTRY_EXPORTS.has(n)));
    expect(names.size).toBeGreaterThan(10);
    expect([...names].filter((n) => !(n in Barrel))).toEqual([]);
  });
});

describe('test seams', () => {
  it('keeps them off the package barrel', () => {
    expect(Object.keys(Barrel).filter((k) => k.endsWith('ForTests'))).toEqual([]);
  });

  it('reaches every one through the test-seams entry', async () => {
    const seams = await import('@weasel-js/core/test-seams');
    expect(Object.keys(seams).length).toBeGreaterThan(0);
    expect(Object.keys(seams).every((k) => k.endsWith('ForTests'))).toBe(true);
  });
});
