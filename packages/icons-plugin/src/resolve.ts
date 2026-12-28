import { existsSync } from 'node:fs';
import { basename, dirname, isAbsolute } from 'node:path';
import type { UnpluginBuildContext } from 'unplugin';
import { SOURCE, type GenSource, type LoadKind } from './gens.ts';
import { genFile, isGenFileName } from './tables.ts';

/** What a bundler says an import loads: a file it reads, one it leaves to run time, or nothing it can find. */
type Answer = { readonly at: 'file' | 'external'; readonly path: string } | { readonly at: 'unresolved' };

const UNRESOLVED: Answer = { at: 'unresolved' };

type Resolve = (spec: string, importer: string, options: { kind: LoadKind }) => Promise<{ id: string; external?: unknown } | null>;

/** The bundler's own resolution of `spec`: its context's `resolve`, or esbuild's, which unplugin's context leaves out. */
async function ask(ctx: Partial<UnpluginBuildContext>, spec: string, kind: LoadKind, file: string, id: string): Promise<Answer> {
  if ('resolve' in ctx && typeof ctx.resolve === 'function') {
    const hit = await (ctx.resolve as Resolve)(spec, id, { kind }).catch(() => null);
    return hit ? { at: hit.external ? 'external' : 'file', path: hit.id.split('?')[0]! } : UNRESOLVED;
  }
  const native = ctx.getNativeBuildContext?.();
  if (native?.framework !== 'esbuild' || !isAbsolute(file)) return UNRESOLVED;
  const hit = await native.build.resolve(spec, { importer: file, resolveDir: dirname(file), namespace: 'file', kind });
  if (hit.errors.length > 0) return UNRESOLVED;
  if (hit.external) return { at: 'external', path: hit.path };
  // Another namespace's path is its plugin's own name for a module, whatever file it spells.
  return { at: 'file', path: hit.namespace === 'file' ? hit.path : '' };
}

/** The file on disk a bundler's answer names, if any. Only a specifier the bundler could not resolve is looked for by its spelling. */
function fileOf(answer: Answer, spec: string, file: string): string | undefined {
  if (answer.at === 'unresolved') return isAbsolute(spec) || (isAbsolute(file) && /^\.\.?\//.test(spec)) ? genFile(spec, file) : undefined;
  return answer.at === 'file' || isAbsolute(answer.path) ? answer.path : undefined;
}

/** The icons.gen files a module loads. */
export interface FoundGens {
  /** Each specifier an import declaration names, with its file. */
  readonly imported: ReadonlyMap<string, string>;
  /** Every file, however it is loaded. */
  readonly files: readonly string[];
  /** The module's source, its uses less those that turned out to load something else. */
  readonly source: GenSource | undefined;
}

/** The icons.gen file each use in `source` loads, as the bundler resolves it, since that is the module whose `icon()` runs. */
export async function genFiles(ctx: object, source: GenSource | undefined, file: string, id: string): Promise<FoundGens> {
  const imported = new Map<string, string>();
  const files = new Set<string>();
  if (!source || 'error' in source) return { imported, files: [], source };
  // A package's conditions can send an import and a require of one specifier to different files.
  const loads = new Map(source.uses.map((u) => [`${u.kind}\0${u.spec}`, u]));
  const confirmed = new Set<string>();
  for (const { spec, kind, probe } of loads.values()) {
    const gen = fileOf(await ask(ctx, spec, kind, file, id), spec, file);
    if (!gen || !SOURCE.test(gen) || !existsSync(gen) || (probe && !isGenFileName(basename(gen)))) continue;
    if (probe) confirmed.add(spec);
    files.add(gen);
    if (kind === 'import-statement') imported.set(spec, gen);
  }
  const uses = source.uses.flatMap((u) => (!u.probe ? u : confirmed.has(u.spec) ? { ...u, probe: false } : []));
  return { imported, files: [...files], source: { ...source, uses } };
}
