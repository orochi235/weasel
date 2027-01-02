/**
 * Every `var(--wzl-*)` in live source names a property something declares: a
 * theme token, or a custom property the same package sets itself. A read of a
 * name nothing declares resolves to nothing and silently drops the declaration
 * it sits in.
 *
 * The exception is an override hook: a property a component reads, with a
 * fallback, purely so a consumer can set it on a container. Those are declared
 * in `packages/theme/src/hooks.ts`, which is also what puts them in the token
 * manifest, and they must carry the fallback.
 *
 * Runs under tsx so theme modules resolve through the root tsconfig's paths to
 * source, with no build first.
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { TOKEN_HOOKS, type TokenHook } from '../packages/theme/src/hooks';
import { stanceSlotNames } from '../packages/theme/src/values/panel';
import { stripComments } from './lib/cssBlocks.ts';
import { cli } from './lib/help.mjs';
import { workspaceOf } from './lib/package-dirs.mjs';

/** Override hooks: read with a fallback, declared by no theme on purpose. */
export const HOOKS = new Set(TOKEN_HOOKS.map((h) => `--wzl-${h.name}`));

/** Per-stance slots: read with a fallback, declared by a theme only where a stance differs. */
const STANCE_SLOT_NAMES = stanceSlotNames();

/** Set inline at runtime by `useAppearance` on the element that names them, so no stylesheet or theme declares them. */
const RUNTIME_PROPS = new Set(['--wzl-grade', '--wzl-emphasis-fg']);

export interface SourceFile {
  readonly path: string;
  readonly source: string;
}

export interface Offender {
  readonly file: string;
  readonly line: number;
  readonly name: string;
  readonly reason: string;
}

const READ = /var\(\s*(--wzl-[\w-]+)\s*(,)?/g;
const CSS_DECL = /(?<![\w(-])(--wzl-[\w-]+)\s*:/g;
const JS_DECL = /['"`](--wzl-[\w-]+)['"`]\s*[:,)\]]/g;

/** `packages/ui/src/x.css` → `packages/ui`: the scope a local declaration covers. */
const scopeOf = (path: string) => workspaceOf(path) ?? path.split('/').slice(0, 2).join('/');

export function findUndeclaredReads(
  files: readonly SourceFile[],
  themeTokens: ReadonlySet<string>,
  hooks: ReadonlySet<string> = new Set([...HOOKS, ...STANCE_SLOT_NAMES]),
): Offender[] {
  const local = new Map<string, Set<string>>();
  for (const { path, source } of files) {
    const scope = local.get(scopeOf(path)) ?? new Set();
    const code = stripComments(source);
    for (const m of code.matchAll(CSS_DECL)) scope.add(m[1]);
    for (const m of code.matchAll(JS_DECL)) scope.add(m[1]);
    local.set(scopeOf(path), scope);
  }

  const out: Offender[] = [];
  for (const { path, source } of files) {
    const declared = local.get(scopeOf(path))!;
    stripComments(source)
      .split('\n')
      .forEach((line, i) => {
        for (const [, name, comma] of line.matchAll(READ)) {
          // `var(--wzl-swatch-${name})`: the name is built at runtime, so there is nothing to check.
          if (name.endsWith('-')) continue;
          if (themeTokens.has(name) || declared.has(name) || RUNTIME_PROPS.has(name)) continue;
          if (!hooks.has(name)) {
            out.push({ file: path, line: i + 1, name, reason: 'declared by no theme' });
          } else if (!comma) {
            out.push({ file: path, line: i + 1, name, reason: 'override hook read without a fallback' });
          }
        }
      });
  }
  return out;
}

/** A theme token is declared by every theme, so a fallback on it never fires. Stance slots and hooks are exempt: a theme may
 *  leave those undeclared. Stylesheets only — an icon's SVG markup in TS can render
 *  as an image, outside any document that declares tokens. Core is exempt too: it
 *  draws on a page that may load no theme, where the fallback is all there is. */
export function findThemeTokenFallbacks(
  files: readonly SourceFile[],
  themeTokens: ReadonlySet<string>,
  exempt: ReadonlySet<string> = new Set([...HOOKS, ...STANCE_SLOT_NAMES]),
): Offender[] {
  const out: Offender[] = [];
  for (const { path, source } of files) {
    if (!/\.(css|less)$/.test(path) || path.startsWith('packages/core/')) continue;
    stripComments(source)
      .split('\n')
      .forEach((line, i) => {
        for (const [, name, comma] of line.matchAll(READ)) {
          if (comma && themeTokens.has(name) && !exempt.has(name)) {
            out.push({ file: path, line: i + 1, name, reason: 'theme token read with a fallback it can never take' });
          }
        }
      });
  }
  return out;
}

/** The fallback text of the `var()` whose name ends at `from`, whitespace collapsed, or `undefined` where the
 *  `var()` is never closed. */
function fallbackAt(code: string, from: number): string | undefined {
  let depth = 1;
  let i = from;
  for (; i < code.length && depth > 0; i++) {
    if (code[i] === '(') depth++;
    else if (code[i] === ')') depth--;
  }
  return depth > 0 ? undefined : code.slice(from, i - 1).trim().replace(/\s+/g, ' ');
}

const HOOK_READ = /var\(\s*(--wzl-[\w-]+)\s*,/g;

/** A hook's listed `value` is what the theme editor shows as unset, so every stylesheet read of it falls back to that,
 *  unless the hook is marked `varies`. */
export function findHookFallbackDrift(files: readonly SourceFile[], hooks: readonly TokenHook[] = TOKEN_HOOKS): Offender[] {
  const fixed = new Map(hooks.filter((h) => !h.varies).map((h) => [`--wzl-${h.name}`, h.value.trim().replace(/\s+/g, ' ')]));
  const out: Offender[] = [];
  for (const { path, source } of files) {
    if (!/\.(css|less)$/.test(path)) continue;
    const code = stripComments(source);
    for (const m of code.matchAll(HOOK_READ)) {
      const listed = fixed.get(m[1]);
      if (listed === undefined) continue;
      const read = fallbackAt(code, m.index + m[0].length);
      if (read === listed) continue;
      const line = code.slice(0, m.index).split('\n').length;
      const reason = read === undefined ? 'is read by a `var()` that is never closed' : `falls back to \`${read}\`, but its hook lists \`${listed}\``;
      out.push({ file: path, line, name: m[1], reason });
    }
  }
  return out;
}

const CHROME_ROLE = /token:\s*'--wzl-([\w-]+)',\s*fallback:\s*'([^']+)'/g;

/** A canvas chrome role is painted in its fallback on a page with no theme, so in a package it is the built-in theme's
 *  dark value, or the hook's listed one. An app's roles follow tokens of its own. */
export function findChromeRoleDrift(
  files: readonly SourceFile[], dark: Readonly<Record<string, string>>, hooks: readonly TokenHook[] = TOKEN_HOOKS,
): Offender[] {
  const listed = new Map(hooks.map((h) => [h.name, h.value]));
  const out: Offender[] = [];
  for (const { path, source } of files) {
    if (!path.startsWith('packages/') || /\.test\.tsx?$/.test(path)) continue;
    for (const m of source.matchAll(CHROME_ROLE)) {
      const name = `--wzl-${m[1]}`;
      const want = dark[name] ?? listed.get(m[1]);
      if (want === m[2]) continue;
      out.push({
        file: path, line: source.slice(0, m.index).split('\n').length, name,
        reason: want === undefined ? 'a chrome role no theme or hook declares' : `falls back to \`${m[2]}\`, but the theme has \`${want}\``,
      });
    }
  }
  return out;
}

/** The accent tokens are fills; `--wzl-accent-fg` is the accent for text. Kept
 *  apart so a toned surface can rebind fills translucent without fading its text. */
const ACCENT_FILL_AS_TEXT = /(?<![\w-])color\s*:\s*var\(\s*(--wzl-accent(?:-base|-strong|-hover)?)\s*[,)]/g;

export function findAccentFillAsText(files: readonly SourceFile[]): Offender[] {
  const out: Offender[] = [];
  for (const { path, source } of files) {
    stripComments(source)
      .split('\n')
      .forEach((line, i) => {
        for (const [, name] of line.matchAll(ACCENT_FILL_AS_TEXT)) {
          out.push({ file: path, line: i + 1, name, reason: 'text painted with an accent fill; use --wzl-accent-fg' });
        }
      });
  }
  return out;
}

const SKIP_DIRS = new Set(['node_modules', 'dist', 'dist-demo', 'dist-examples', 'generated']);
const isSource = (name: string) =>
  /\.(css|less|ts|tsx)$/.test(name) && !/\.(test|spec|stories)\.(ts|tsx)$/.test(name) && !name.endsWith('.d.ts');

function* walk(dir: string): Generator<string> {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) yield* walk(full);
    else if (isSource(entry)) yield full;
  }
}

interface ThemeLike {
  readonly tokens: Record<string, unknown>;
  readonly extends: ThemeLike | null;
}

const isTheme = (v: unknown): v is ThemeLike =>
  typeof v === 'object' && v !== null && 'tokens' in v && 'extends' in v && typeof (v as ThemeLike).tokens === 'object';

/** Every token of every baked theme. */
async function bakedTokens(root: string): Promise<Set<string>> {
  const names = new Set<string>();
  const { BAKED_THEMES } = await import(pathToFileURL(join(root, 'packages/theme/src/generated/themes.ts')).href);
  for (const t of Object.values(BAKED_THEMES) as ThemeLike[]) for (const n of Object.keys(t.tokens)) names.add(`--wzl-${n}`);
  return names;
}

/** The built-in theme's tokens at its default selection, as `--wzl-…` names. */
async function defaultTokens(root: string): Promise<Readonly<Record<string, string>>> {
  const { THEMES } = await import(pathToFileURL(join(root, 'packages/theme/src/generated/themes.ts')).href);
  const { axes, selections } = THEMES.weasel as {
    axes: Record<string, { default: string }>; selections: Record<string, Record<string, string>>;
  };
  return selections[Object.entries(axes).map(([axis, a]) => `${axis}=${a.default}`).join(',')]!;
}

/** Every token of every baked theme, and of every theme a live module builds with `defineTheme`. */
async function themeTokens(root: string, files: readonly SourceFile[]): Promise<Set<string>> {
  const names = await bakedTokens(root);

  const modules = files.filter((f) => /\.tsx?$/.test(f.path) && /=\s*defineTheme\(/.test(f.source));
  for (const f of modules) {
    const mod: Record<string, unknown> = await import(pathToFileURL(join(root, f.path)).href);
    for (const v of Object.values(mod)) {
      for (let t = isTheme(v) ? v : null; t; t = t.extends) for (const n of Object.keys(t.tokens)) names.add(`--wzl-${n}`);
    }
  }
  return names;
}

const invokedDirectly = process.argv[1]?.endsWith('check-token-reads.ts');
if (invokedDirectly) {
  cli(import.meta.url, {
    summary:
      'Fails on a var(--wzl-*) in live source that nothing declares, a theme token read with a fallback, an override hook whose fallback drifts from its listed value, a canvas chrome role whose fallback drifts from the theme, or a text color read from an accent fill token.',
    notes: 'Reads from the current directory: run it from the repo root.',
  });
  const root = process.cwd();
  const dirs = ['packages', 'apps'].map((d) => join(root, d));
  const files = dirs.flatMap((d) => [...walk(d)]).map((f) => ({ path: relative(root, f), source: readFileSync(f, 'utf8') }));
  // A hook's listed value is its stylesheet fallback copied, read where the stylesheet's package declares it.
  const reading = files.filter((f) => !f.path.startsWith('packages/theme/src/hooks/'));
  const offenders = findUndeclaredReads(reading, await themeTokens(root, files));
  const misused = findAccentFillAsText(files);
  const deadFallbacks = findThemeTokenFallbacks(files, await bakedTokens(root));
  const drift = findHookFallbackDrift(files);
  const roles = findChromeRoleDrift(files, await defaultTokens(root));
  for (const o of [...offenders, ...misused, ...deadFallbacks, ...drift, ...roles]) console.error(`${o.file}:${o.line}  ${o.name}  ${o.reason}`);
  if (offenders.length > 0) {
    console.error(`\n${offenders.length} --wzl-* read(s) nothing declares. Point them at a theme token, or add a real override hook to its family in packages/theme/src/hooks/.`);
  }
  if (misused.length > 0) console.error(`\n${misused.length} text color(s) read an accent fill token.`);
  if (deadFallbacks.length > 0) console.error(`\n${deadFallbacks.length} theme token read(s) carry a fallback. Every theme declares these; drop the fallback.`);
  if (drift.length > 0) {
    console.error(`\n${drift.length} override hook read(s) fall back to something other than the hook's listed value. Make them agree, or mark the hook \`varies\` and say why in its description.`);
  }
  if (roles.length > 0) console.error(`\n${roles.length} canvas chrome role(s) disagree with the theme. A role's fallback is its token's dark value, or its hook's listed one.`);
  if (offenders.length + misused.length + deadFallbacks.length + drift.length + roles.length > 0) process.exit(1);
  console.log(`token reads: clean (${files.length} files)`);
}
