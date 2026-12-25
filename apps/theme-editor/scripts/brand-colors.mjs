/**
 * The fetching, parsing, rendering and writing behind `gen-brand-colors.mjs`,
 * kept apart from its run so it can be tested on fixed input.
 */
import { existsSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * A fetch that fails on a non-2xx answer, so a block page is never parsed as
 * the source, and on no answer within `ms`, so a stalled source cannot hang the run.
 * A caller's own `init.signal` still cancels it, rejecting with the caller's reason.
 */
export async function get(url, init = {}, ms = 30_000) {
  const timeout = AbortSignal.timeout(ms);
  const signal = init.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
  let r;
  try {
    r = await fetch(url, { ...init, signal });
  } catch (e) {
    // Only this function's own timeout is "no answer in ms"; a caller's abort,
    // even a timeout of its own, keeps the caller's reason.
    if (timeout.aborted && e === timeout.reason) throw new Error(`gen-brand-colors: ${url} gave no answer in ${ms} ms`);
    throw e;
  }
  if (!r.ok) throw new Error(`gen-brand-colors: ${url} answered ${r.status} ${r.statusText}`);
  return r;
}

/** Where the tables go, from this file rather than the cwd, so the script runs from anywhere. */
export const PALETTE_FILES = {
  lego: join(import.meta.dirname, '../src/palette/legoColors.ts'),
  copic: join(import.meta.dirname, '../src/palette/copicColors.ts'),
};

const hex2 = (n) => Number(n).toString(16).padStart(2, '0');

/** sRGB hex to OKLab, so "how colourful is this" is one number. */
function oklab(hex) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((u) => (u <= 0.04045 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/**
 * Near-neutral, by chroma rather than channel spread: LEGO's Black is a
 * blue-black whose channels differ by 25 while its chroma is under 0.02, so a
 * spread test keeps it.
 */
function isNeutral(hex) {
  const [L, a, b] = oklab(hex);
  return Math.hypot(a, b) < 0.035 || L < 0.22 || L > 0.95;
}

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };

/**
 * An HTML attribute's text with its character references decoded. A named
 * reference outside the few HTML always uses throws, rather than reaching a
 * swatch label as `&eacute;`.
 */
export function decodeEntities(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (ref, body) => {
    const fail = () => new Error(`gen-brand-colors: no decoding for ${ref} in ${JSON.stringify(text)}`);
    if (body[0] === '#') {
      const cp = body[1] === 'x' || body[1] === 'X' ? parseInt(body.slice(2), 16) : Number(body.slice(1));
      if (cp === 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) throw fail();
      return String.fromCodePoint(cp);
    }
    const name = body.toLowerCase();
    if (Object.hasOwn(NAMED, name)) return NAMED[name];
    throw fail();
  });
}

/**
 * Brickset's current-colours page to its solid chromatic rows, sorted by name.
 * Every sort here names its locale, so the machine's own does not reorder the file.
 *
 * Each card is read only up to its own `</article>`, and whether it is wanted
 * is decided by its material link alone, before anything else in it is read: a
 * transparent card with an odd title cannot stop the run. A solid card must
 * then give up its name and colour, or the run throws rather than write a
 * table one colour short.
 */
export function parseLego(html) {
  const rows = [];
  for (const rest of html.split("<article class='set'>").slice(1)) {
    const end = rest.indexOf('</article>');
    if (end < 0) throw new Error(`gen-brand-colors: a LEGO colour card has no </article>; the page's markup changed`);
    const card = rest.slice(0, end);
    // Solid only: a transparent, chrome, pearl or glitter piece is a surface,
    // and one flat hex says nothing useful about it.
    if (!/\/colours\/type-Solid'/.test(card)) continue;
    const title = /title="([^"]+)"/.exec(card)?.[1];
    if (!title) throw new Error(`gen-brand-colors: a solid LEGO colour card has no title`);
    const name = decodeEntities(title);
    const rgb = /background-color\s*:\s*(rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\))/.exec(card);
    if (!rgb) throw new Error(`gen-brand-colors: LEGO ${name} has no readable rgb() background colour`);
    const channels = rgb.slice(2, 5);
    if (channels.some((c) => Number(c) > 255)) throw new Error(`gen-brand-colors: LEGO ${name}'s colour ${rgb[1]} has a channel past 255`);
    const hex = `#${channels.map(hex2).join('')}`;
    if (isNeutral(hex)) continue;
    if (rows.some((r) => r.name === name)) continue;
    rows.push({ name, hex });
  }
  rows.sort((a, b) => a.name.localeCompare(b.name, 'en'));
  return rows;
}

/** A code's tier within its family: `0000` < `000` < `00` < `0` < `01` < … < `10`. */
function copicTier(digits) {
  return /^0+$/.test(digits) ? -digits.length : Number(digits);
}

/**
 * Copic's own order: by family, then palest first. A numeric compare reads
 * `B0000`, `B000` and `B00` as the same number and breaks the tie however it
 * likes; Copic puts more zeros paler, so the extra-pale tiers run 0000 first.
 */
export function copicCodeOrder(a, b) {
  const [, fa, da] = /^(.*?)(\d*)$/.exec(a);
  const [, fb, db] = /^(.*?)(\d*)$/.exec(b);
  return fa.localeCompare(fb, 'en') || copicTier(da) - copicTier(db) || a.localeCompare(b, 'en');
}

/**
 * meodai/copic-colors' `colors.json` to the marker rows, in code order. A row
 * with a number is a marker, and must give its name and a sampled colour or
 * the run throws; a row with none is not one and is passed over.
 */
export function parseCopic(all) {
  const seen = new Set();
  return all
    .filter((c) => c.number != null && c.number !== '')
    .map((c) => {
      const code = String(c.number);
      if (seen.has(code)) throw new Error(`gen-brand-colors: Copic ${code} appears twice`);
      seen.add(code);
      // A row the generated file's types reject is an upstream change to look at, not one to write.
      if (typeof c.name !== 'string' || !c.name) throw new Error(`gen-brand-colors: Copic ${code} has no name`);
      if (c.extractedColor == null || c.extractedColor === '') throw new Error(`gen-brand-colors: Copic ${code} has no sampled colour`);
      const hex = String(c.extractedColor).toLowerCase();
      if (!/^#[0-9a-f]{6}$/.test(hex)) throw new Error(`gen-brand-colors: Copic ${code}'s colour ${JSON.stringify(c.extractedColor)} is not a #rrggbb hex`);
      return { name: c.name, code, hex };
    })
    .sort((a, b) => copicCodeOrder(a.code, b.code));
}

/** Rows that came back empty mean the source changed shape, not that the range did. */
function nonEmpty(rows, what) {
  if (rows.length === 0) throw new Error(`gen-brand-colors: ${what} gave no rows; the source page or its markup changed`);
  return rows;
}

/** The text of `legoColors.ts` for these rows. Throws on none. */
export function renderLego(rows) {
  nonEmpty(rows, 'LEGO');
  return `// GENERATED by apps/theme-editor/scripts/gen-brand-colors.mjs
// Source: https://brickset.com/colours/status-Current

/** One LEGO colour: Brickset's name and the value it publishes. */
export interface LegoColor {
  readonly name: string;
  readonly hex: string;
}

/**
 * LEGO colours currently in production, solid and opaque, neutrals excluded.
 *
 * Brickset is the source because it carries the one field LDraw's LDConfig
 * does not: production status. LDConfig would put Fabuland Orange and Maersk
 * Blue in here beside Coral and Dark Azure with nothing to tell them apart.
 */
export const LEGO_COLORS: readonly LegoColor[] = [
${rows.map((r) => `  { name: ${JSON.stringify(r.name)}, hex: '${r.hex}' },`).join('\n')}
];
`;
}

/** The text of `copicColors.ts` for these rows. Throws on none. */
export function renderCopic(rows) {
  nonEmpty(rows, 'Copic');
  return `// GENERATED by apps/theme-editor/scripts/gen-brand-colors.mjs
// Source: https://github.com/meodai/copic-colors (MIT), sampled from copic.jp

/** One Copic marker: its code, its name, and the colour of its swatch. */
export interface CopicColor {
  readonly name: string;
  readonly code: string;
  readonly hex: string;
}

/**
 * The Copic range.
 *
 * Values are the colour sampled from each marker's swatch image on copic.jp,
 * not the tidied hex that dataset also carries — a marker's colour is a
 * measurement, and the sample is the closer account of it. The grays are kept:
 * the N, C, W and T families are a deliberate part of the system rather than
 * the accident that a LEGO gray is.
 */
export const COPIC_COLORS: readonly CopicColor[] = [
${rows.map((r) => `  { name: ${JSON.stringify(r.name)}, code: ${JSON.stringify(r.code)}, hex: '${r.hex}' },`).join('\n')}
];
`;
}

/**
 * Write each `[path, text]` beside its target first and move them all into
 * place only once every write has succeeded, so a failed write (a full disk, a
 * missing directory) leaves every target as it was rather than some new and some old.
 * A move that fails puts back the targets already moved, from copies set aside.
 *
 * A target that exists and is not a regular file is refused before anything is
 * staged. Cleanup after a failure tries every step whatever the others do, and
 * the original failure is what is thrown, with any cleanup failure attached
 * (an `AggregateError` whose first error is the original); a backup that could
 * not be put back is left in place and named, being the only copy of the old table.
 */
export function writeTogether(files) {
  for (const [path] of files) {
    const st = statSync(path, { throwIfNoEntry: false });
    if (st && !st.isFile()) throw new Error(`gen-brand-colors: ${path} exists and is not a regular file; nothing was written`);
  }
  const staged = [];
  try {
    for (const [path, text] of files) {
      const tmp = `${path}.${process.pid}.tmp`;
      // Recorded before the write, so one that fails partway is still removed.
      staged.push([tmp, path]);
      writeFileSync(tmp, text);
    }
  } catch (e) {
    throw withCleanupErrors(e, removeAll(staged.map(([tmp]) => tmp)));
  }
  publish(staged);
}

/** Try `step` on each item, every one whatever the others do; the errors, in order. */
function attemptEach(items, step) {
  const errors = [];
  for (const item of items) {
    try {
      step(item);
    } catch (err) {
      errors.push(err);
    }
  }
  return errors;
}

const removeAll = (paths) => attemptEach(paths, (p) => rmSync(p, { force: true }));

/** `original` itself when cleanup went cleanly, else it with the cleanup's failures attached. */
function withCleanupErrors(original, secondary) {
  if (secondary.length === 0) return original;
  const said = secondary.map((err) => err?.message ?? String(err)).join('; ');
  return new AggregateError([original, ...secondary], `${original?.message ?? original} (cleanup also failed: ${said})`, { cause: original });
}

/** Move each staged `[tmp, path]` into place, every target as it was if one move fails. */
function publish(staged) {
  const placed = [];
  try {
    for (const [tmp, path] of staged) {
      const kept = existsSync(path) ? `${path}.${process.pid}.bak` : null;
      if (kept) renameSync(path, kept);
      placed.push([path, kept]);
      renameSync(tmp, path);
    }
  } catch (e) {
    const secondary = attemptEach(placed.reverse(), ([path, kept]) => {
      if (!kept) return rmSync(path, { force: true });
      try {
        renameSync(kept, path);
      } catch (err) {
        throw new Error(`could not put ${path} back; its old text is still in ${kept}`, { cause: err });
      }
    });
    secondary.push(...removeAll(staged.map(([tmp]) => tmp)));
    throw withCleanupErrors(e, secondary);
  }
  const left = attemptEach(
    placed.filter(([, kept]) => kept),
    ([, kept]) => rmSync(kept, { force: true }),
  );
  if (left.length > 0) throw new AggregateError(left, `gen-brand-colors: the tables were written, but ${left.length} backup(s) could not be removed`);
}
