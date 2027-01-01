/** The shader programs a paint kind declares, kept apart from every other holder of their ids. */

import { assemblePaintWgsl } from '../gpu/webgpu/wgsl/paintPrelude';
import type { PaintDrawKind } from '../paintKindTypes';
import { authoredPaintWgsl, snapshotSource, type ProgramSource } from './registerProgram';

/** Names a program `kind` declares under `id`, and never one `registerProgram` holds there. Compared by identity:
 *  {@link kindProgram} answers one object for a pair, so a re-registered kind's source replaces the old one's in place. */
export interface KindProgram { readonly kind: string; readonly id: string }

/** What a renderer keeps a compiled program under: an id given to `registerProgram`, or a paint kind's own program. */
export type ProgramKey = string | KindProgram;

/** Never emptied: a renderer may hold a compiled program under any of them. */
const KEYS = new Map<string, Map<string, KindProgram>>();

/** The key of the program `kind` declares under `id`. */
export function kindProgram(kind: string, id: string): KindProgram {
  let ids = KEYS.get(kind);
  if (!ids) KEYS.set(kind, ids = new Map<string, KindProgram>());
  let key = ids.get(id);
  if (!key) ids.set(id, key = Object.freeze({ kind, id }));
  return key;
}

/** `key` as a message names it, quoted. */
export const programName = (key: ProgramKey): string =>
  (typeof key === 'string' ? `"${key}"` : `"${key.id}" of paint kind "${key.kind}"`);

/** One program of a kind's `programs`, as it stood when the kind was registered. */
export interface DeclaredProgram {
  readonly key: KindProgram;
  /** Its WGSL inside the paint prelude. */
  readonly source: ProgramSource;
}

const DECLARED = new WeakMap<PaintDrawKind, ReadonlyMap<string, DeclaredProgram>>();
const NONE: ReadonlyMap<string, DeclaredProgram> = new Map();

/** Read `kind`'s `programs` for {@link declaredPrograms}. Throws for one with no source, or WGSL that cannot be assembled. */
export function readPrograms(kind: PaintDrawKind): void {
  const programs = new Map<string, DeclaredProgram>();
  for (const [id, declared] of Object.entries(kind.programs ?? {})) {
    if (!declared.glsl && !declared.wgsl) {
      throw new Error(`weasel registerPaintDrawKind: kind "${kind.id}" declares program "${id}" with no source.`);
    }
    if (declared.glsl && !declared.glsl.vert) {
      throw new Error(`weasel registerPaintDrawKind: kind "${kind.id}" declares GLSL program "${id}" with no vertex stage.`);
    }
    programs.set(id, { key: kindProgram(kind.id, id), source: paintProgramSource(declared) });
  }
  DECLARED.set(kind, programs);
}

/** The programs a registered kind declares, by id. */
export const declaredPrograms = (kind: PaintDrawKind): ReadonlyMap<string, DeclaredProgram> => DECLARED.get(kind) ?? NONE;

/** Every program a registered kind's `bind` may name. */
export const bindablePrograms = (kind: PaintDrawKind): ProgramKey[] =>
  [...[...declaredPrograms(kind).values()].map(({ key }) => key), ...(kind.registeredPrograms ?? [])];

function paintProgramSource(declared: ProgramSource): ProgramSource {
  if (!declared.wgsl) return snapshotSource(declared);
  const source = snapshotSource({ ...declared, wgsl: { frag: assemblePaintWgsl(declared.wgsl) } });
  authoredPaintWgsl.set(source.wgsl!, { ...declared.wgsl });
  return source;
}
