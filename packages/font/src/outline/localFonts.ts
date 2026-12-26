/**
 * Local Font Access → outline registrations.
 *
 * The dynamic canvas-SDF tier can render any installed family without ever
 * seeing its bytes: it asks canvas 2D to `fillText` and takes the pixels. The
 * outline tier cannot — it needs the actual font file — and the only web API
 * that hands one over is `window.queryLocalFonts()`, which is Chromium-only
 * and gated behind a permission prompt that requires a user gesture.
 *
 * So this is the one part of the tier a consumer has to *ask* for, from a
 * click. A refusal is ordinary: no registrations, and large text keeps
 * rendering from the SDF tier. Safari and Firefox have no equivalent API at
 * all, so "denied" is the permanent state for most of the web.
 *
 * Registration is eager but reading is lazy: every matching face gets a thunk
 * that calls `FontData.blob()` at first glyph request. A machine can have
 * hundreds of faces and a `.ttc` runs to tens of megabytes.
 */

import type { FontStyle } from '../fontStyle';
import { createOpenTypeParser } from './opentypeParser';
import { listFontOutlines, outlineCssSource, registerOutlineFace, type OutlineFaceInfo } from './outlineRegistry';
import { caselessFamily, cssString } from '../cssFamily';

/**
 * The slice of the Local Font Access API this module uses. `queryLocalFonts`
 * is not in TypeScript's DOM types.
 */
interface LocalFontData {
  postscriptName: string;
  fullName: string;
  family: string;
  style: string;
  blob(): Promise<Blob>;
}

type LocalFontWindow = typeof globalThis & {
  queryLocalFonts?: (opts?: { postscriptNames?: string[] }) => Promise<LocalFontData[]>;
};

/** Is the Local Font Access API present at all? False on every non-Chromium
 *  browser and in any non-secure context. */
export function canQueryLocalFonts(): boolean {
  return typeof globalThis !== 'undefined'
    && typeof (globalThis as LocalFontWindow).queryLocalFonts === 'function';
}

/**
 * CSS weights for the weight words that appear in a `style` string.
 *
 * Ordered longest-first where one name contains another ("ExtraBold" before
 * "Bold", "DemiBold" before "Bold"), because the match is a substring scan
 * and "Bold" would otherwise claim every heavier face for 700.
 */
const WEIGHT_WORDS: readonly (readonly [string, number])[] = [
  ['extrablack', 950], ['ultrablack', 950], ['extraheavy', 950], ['ultraheavy', 950],
  ['extrabold', 800], ['ultrabold', 800],
  ['extralight', 200], ['ultralight', 200],
  ['semibold', 600], ['demibold', 600],
  ['semilight', 350], ['demilight', 350],
  ['demi', 600],
  ['black', 900], ['heavy', 900],
  ['bold', 700],
  ['medium', 500],
  ['light', 300],
  ['thin', 100], ['hairline', 100],
  ['book', 400], ['regular', 400], ['normal', 400],
];

/**
 * A qualifier naming a width other than normal, which the registry's (family, weight, style) slots have no place for.
 * The short forms count only as a whole word, since other words hold them ("Text", "Expert"). "Extra", "semi", and
 * the other prefixes {@link PLAIN_WORDS} lists are gone from a qualifier by the time it is read.
 */
const WIDTH_WORDS = /cond|wide|narrow|compress|expanded|extended|^x{0,2}(?:cn|ext|exp|compr)$/;

/** Lowercased, with a split weight name closed up: "Demi Bold" and
 *  "Semi-Bold" read as the single words the table above lists, and an
 *  abbreviated one ("XLight", "X Bold") as the word it abbreviates. */
function joinWeightWords(style: string): string {
  return style.toLowerCase()
    .replace(/\bx[\s_-]*(?=light|bold|black|heavy)/g, 'extra')
    .replace(/\b(extra|ultra|semi|demi)[\s_-]+/g, '$1');
}

/**
 * Parse a `FontData.style` string — "Regular", "Bold Italic", "Condensed
 * ExtraLight Oblique", "W6" — into the CSS variant the kit's registry is keyed by.
 *
 * Anything unrecognized lands on 400/normal.
 */
export function parseFontStyle(style: string): { weight: number; style: FontStyle } {
  const s = joinWeightWords(style);
  return { weight: weightOf(s) ?? 400, style: isSlanted(s) ? 'italic' : 'normal' };
}

/** The weight `s` names, by the substring scan {@link WEIGHT_WORDS} is ordered for. */
function weightOf(s: string): number | undefined {
  return WEIGHT_WORDS.find(([word]) => s.includes(word))?.[1] ?? numberedWeight(s);
}

const isSlanted = (s: string): boolean => s.includes('italic') || s.includes('oblique');

/** A Japanese face's numbered weight, `W0` to `W9` (Hiragino Sans), as hundreds. */
const NUMBERED_WEIGHT = /(?:^|[\s_-])w(\d)(?=$|[\s_-])/;

function numberedWeight(style: string): number | undefined {
  const m = NUMBERED_WEIGHT.exec(style);
  return m ? Math.max(1, Number(m[1])) * 100 : undefined;
}

/**
 * The weight and slant words, which a word of a style string may run together ("BoldItalic"), the prefixes
 * `joinWeightWords` closes up onto a weight the table lacks ("ultrathin"), and the names of a family's regular face.
 * "Book" is left out: it is lighter than a Roman or Regular it shares the 400 slot with (Avenir).
 */
const PLAIN_WORDS: readonly string[] = [
  ...WEIGHT_WORDS.map(([word]) => word).filter((word) => word !== 'book'),
  'italic', 'oblique', 'extra', 'ultra', 'semi', 'roman', 'plain',
];

/**
 * What each word of a `FontData.style` string says besides weight and slant:
 * "Condensed", "Display", "Poster". A face with none is the plain member of its
 * slot, and the one to keep when two faces collide. A word counts unless it is
 * made of nothing but weight and slant words, so "CondensedBold" leaves
 * "condensed" and "BoldItalic" leaves nothing. "W0" counts: it is lighter than
 * the W1 it shares the 100 slot with (Hiragino Sans).
 */
function styleQualifiers(style: string): string[] {
  return joinWeightWords(style).split(/[\s_-]+/)
    .map((word) => PLAIN_WORDS.reduce((rest, p) => rest.replaceAll(p, ''), word))
    .filter((rest) => rest === 'w0' || (rest !== '' && !NUMBERED_WEIGHT.test(rest)));
}

/** Options for `enableLocalFontOutlines`. */
export interface LocalFontOutlinesOptions {
  /**
   * Restrict registration to these families, matched as CSS matches a family
   * name, without regard to case, and registered under the spelling given.
   * Defaults to every installed family, which can be hundreds of registry
   * entries.
   */
  families?: readonly string[];
  /**
   * Replace an outline face the app registered itself for the same variant.
   * Defaults to false: such a face is kept, and counted in `kept`. A face an
   * earlier call registered is always replaced.
   */
  replace?: boolean;
}

/** What `enableLocalFontOutlines` registered. */
export interface LocalFontOutlinesResult {
  /** Families that now have at least one outline face, in menu order. */
  families: readonly string[];
  /** Total faces this call registered across those families, less any a subscriber replaced or dropped as it landed. */
  faces: number;
  /** Installed faces left unregistered because the app had registered that variant itself. */
  kept: number;
}

/**
 * Which families to register an installed one under: every spelling of it in
 * `families`, or its own where nothing narrows the request. The registry keys
 * a family by its exact spelling, as the tiers beside it do.
 */
function spellingsOf(families: readonly string[] | undefined): (installed: string) => Iterable<string> {
  if (!families) return (installed) => [installed];
  const wanted = new Map<string, Set<string>>();
  for (const family of families) {
    const key = caselessFamily(family);
    wanted.set(key, (wanted.get(key) ?? new Set()).add(family));
  }
  return (installed) => wanted.get(caselessFamily(installed)) ?? [];
}

/**
 * The installed face for each (family, weight, style) slot, and the family to register it under.
 *
 * Several can land on one slot: "Avenir Next Demi Bold" and "Avenir Next Display Demi Bold" both reduce to
 * 600/normal, and the least-qualified name takes it. A face of another width ("Helvetica Neue Condensed Black")
 * takes none: the SDF tier asks CSS for a normal width, so text would change width across the outline threshold.
 */
function chooseFaces(
  data: readonly LocalFontData[], families: readonly string[] | undefined,
): Iterable<{ family: string; font: LocalFontData }> {
  const spellings = spellingsOf(families);
  const chosen = new Map<string, { family: string; font: LocalFontData; qualifiers: number }>();
  for (const font of data) {
    const words = styleQualifiers(font.style);
    if (words.some((word) => WIDTH_WORDS.test(word))) continue;
    const { weight, style } = parseFontStyle(font.style);
    for (const family of spellings(font.family)) {
      const key = `${family}|${weight}|${style}`;
      const prev = chosen.get(key);
      if (prev && prev.qualifiers <= words.length) continue;
      chosen.set(key, { family, font, qualifiers: words.length });
    }
  }
  return chosen.values();
}

/** The requests holding one face this module registered. `release` drops the face's current registration. */
interface FaceHold { count: number; release: () => void }

/** The hold on each registration this module made. A later call may replace any of them, whatever `replace` says. */
const holds = new WeakMap<OutlineFaceInfo, FaceHold>();

function retain(hold: FaceHold): () => void {
  hold.count++;
  return () => { if (--hold.count === 0) hold.release(); };
}

/**
 * Ask for permission to read installed fonts, and register outline sources
 * for the faces it returns. **Must be called from a user gesture** — the
 * permission prompt requires one, and without it the call rejects.
 *
 * Rejects when the API is missing or the user denies; neither leaves the
 * registry in a partial state. Guard the call with {@link canQueryLocalFonts}
 * where the browser may lack the API.
 */
export async function enableLocalFontOutlines(
  opts: LocalFontOutlinesOptions = {},
): Promise<LocalFontOutlinesResult> {
  return (await registerLocalFontOutlines(opts)).result;
}

/** The outline faces one request registered or shares, and the release of its hold on them. */
export interface HeldLocalFontOutlines {
  readonly result: LocalFontOutlinesResult;
  /** Lets go of this request's faces. Each is dropped once no other request holds it, unless the app has registered over it since. */
  release(): void;
}

/** {@link enableLocalFontOutlines}, keeping hold of the registrations it made. In-package only. */
export async function registerLocalFontOutlines(
  opts: LocalFontOutlinesOptions = {},
  share = false,
): Promise<HeldLocalFontOutlines> {
  const query = (globalThis as LocalFontWindow).queryLocalFonts;
  if (typeof query !== 'function') {
    throw new Error(
      'weasel enableLocalFontOutlines: this browser has no Local Font Access API ' +
      '(queryLocalFonts). Large text keeps rendering from the SDF tier. Check canQueryLocalFonts() before calling.',
    );
  }

  const data = await query.call(globalThis);
  const wanted = new Set<string>();
  const made: (() => boolean)[] = [];
  const releases: (() => void)[] = [];
  let kept = 0;
  for (const { family, font } of chooseFaces(data, opts.families)) {
    const variant = parseFontStyle(font.style);
    const current = () => outlineCssSource(family, variant.weight, variant.style)?.registration;
    const existing = current();
    wanted.add(family);
    const held = existing && holds.get(existing);
    if (existing && !held && !opts.replace) {
      kept++;
      continue;
    }
    if (held && share && !opts.replace) {
      releases.push(retain(held));
      continue;
    }
    const { registration, release } = registerOutlineFace(family, variant, () => font.blob(), {
      // The PostScript name is how a member is picked out of a `.ttc`
      // collection, which is what most macOS system families ship as.
      parser: createOpenTypeParser(font.postscriptName || undefined),
      // The DOM already has every installed face; naming it avoids reading
      // the collection file a second time.
      cssSrc: font.postscriptName ? `local(${cssString(font.postscriptName)})` : undefined,
    });
    made.push(() => current() === registration);
    // Requests holding the face this replaced still want one here, so their hold passes to the new registration.
    const hold = held ?? { count: 0, release };
    hold.release = release;
    holds.set(registration, hold);
    releases.push(retain(hold));
  }
  // Read once every face has landed: registering one tells subscribers, who may drop it or register their own over it.
  const outlined = new Set(listFontOutlines().map((face) => face.family));
  const families = [...wanted].filter((family) => outlined.has(family)).sort((a, b) => a.localeCompare(b));
  return {
    result: { families, faces: made.filter((isCurrent) => isCurrent()).length, kept },
    release: () => { for (const release of releases.splice(0)) release(); },
  };
}
