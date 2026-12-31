/**
 * The line, decoration and script metrics a font states for itself, in the
 * kit's units: em fractions, with a rule's `offset` measured *down* from the
 * baseline to its top edge (y grows down) and a script's `shift` positive
 * for a rise.
 *
 * Both glyph tiers derive the record through {@link faceMetricsFromTables},
 * so one font yields one set of numbers whichever tier serves a run.
 */

/** One rule: the top edge's distance below the baseline, and its weight. */
export interface FaceRuleMetrics {
  readonly offset: number;
  readonly thickness: number;
}

/** One script preset: `size` scales the inherited font size, `shift` raises
 *  (positive) or lowers (negative) the baseline, in inherited ems. */
export interface FaceScriptMetrics {
  readonly size: number;
  readonly shift: number;
}

/** What a face says about its line, rules, scripts and letter heights.
 *  Every field is optional: a font may carry some of these tables and not
 *  others. */
export interface FaceMetrics {
  /** Baseline to the top of the face's line box, in ems — the ascent a
   *  browser sets this face with. See {@link verticalMetricsFromTables}. */
  readonly ascent?: number;
  /** Baseline to the bottom of the face's line box, in ems, positive
   *  downward. Present exactly when `ascent` is. */
  readonly descent?: number;
  readonly underline?: FaceRuleMetrics;
  readonly strikethrough?: FaceRuleMetrics;
  readonly superscript?: FaceScriptMetrics;
  readonly subscript?: FaceScriptMetrics;
  /** Height of a flat lowercase letter above the baseline, in ems
   *  (`OS/2.sxHeight`). */
  readonly xHeight?: number;
  /** Height of a flat capital above the baseline, in ems
   *  (`OS/2.sCapHeight`). */
  readonly capHeight?: number;
}

/** The table fields {@link faceMetricsFromTables} reads, in font units, as
 *  the OpenType `post` and `OS/2` tables state them. */
export interface FaceMetricTables {
  unitsPerEm: number;
  hhea?: { ascender?: number; descender?: number };
  post?: { underlinePosition?: number; underlineThickness?: number };
  os2?: {
    fsSelection?: number;
    sTypoAscender?: number;
    sTypoDescender?: number;
    usWinAscent?: number;
    usWinDescent?: number;
    yStrikeoutPosition?: number;
    yStrikeoutSize?: number;
    ySuperscriptYSize?: number;
    ySuperscriptYOffset?: number;
    ySubscriptYSize?: number;
    ySubscriptYOffset?: number;
    sxHeight?: number;
    sCapHeight?: number;
  };
}

// Not registry's isFiniteNumber: `npm run gen:font` runs this file under plain node, which would load registry's dist.
const isFiniteNumber = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

/** `OS/2.fsSelection` bit 7: the font asks to be set by its typo metrics. */
const USE_TYPO_METRICS = 1 << 7;

/**
 * The ascent and descent a browser sets this face with, in ems, descent
 * positive downward.
 *
 * The OpenType rule: `OS/2` `sTypoAscender`/`sTypoDescender` when the font
 * sets `USE_TYPO_METRICS`, otherwise `hhea`. Firefox, and every engine on
 * Linux, follow it; Chromium and WebKit on macOS read `hhea` even when the
 * flag is set, and the DOM edit overlay's measured baseline correction
 * absorbs the difference there.
 *
 * Falls back to the typo pair, then the win pair, when `hhea` is absent or
 * zero.
 */
export function verticalMetricsFromTables(t: FaceMetricTables): { ascent: number; descent: number } | undefined {
  const upem = t.unitsPerEm;
  if (!isFiniteNumber(upem) || upem <= 0) return undefined;
  const os2 = t.os2;
  const pair = (a: unknown, d: unknown, down: boolean) => {
    if (!isFiniteNumber(a) || !isFiniteNumber(d)) return undefined;
    const ascent = a / upem;
    const descent = (down ? d : -d) / upem;
    return isFiniteNumber(ascent) && isFiniteNumber(descent) && ascent + descent > 0 ? { ascent, descent } : undefined;
  };
  const typo = pair(os2?.sTypoAscender, os2?.sTypoDescender, false);
  const hhea = pair(t.hhea?.ascender, t.hhea?.descender, false);
  const win = pair(os2?.usWinAscent, os2?.usWinDescent, true);
  const useTypo = isFiniteNumber(os2?.fsSelection) && (os2.fsSelection & USE_TYPO_METRICS) !== 0;
  return (useTypo ? typo : undefined) ?? hhea ?? typo ?? win;
}

/**
 * Convert raw table values to {@link FaceMetrics}.
 *
 * `post.underlinePosition` and `OS/2.yStrikeoutPosition` are the rule's top
 * edge, positive above the baseline. `ySubscriptYOffset` is positive
 * *downward*, unlike its superscript twin. A zero weight or size is a font
 * that left the field blank, so that entry is dropped and the caller's
 * default applies.
 */
export function faceMetricsFromTables(t: FaceMetricTables): FaceMetrics | undefined {
  const upem = t.unitsPerEm;
  if (!isFiniteNumber(upem) || upem <= 0) return undefined;
  const out: {
    ascent?: number; descent?: number;
    underline?: FaceRuleMetrics; strikethrough?: FaceRuleMetrics;
    superscript?: FaceScriptMetrics; subscript?: FaceScriptMetrics;
    xHeight?: number; capHeight?: number;
  } = {};
  // Checked as em fractions, not as table values: at a magnitude no 16-bit field holds, the division alone can
  // overflow to Infinity or underflow to 0.
  const em = (n: unknown): number | undefined => (isFiniteNumber(n) && isFiniteNumber(n / upem) ? n / upem : undefined);
  const rule = (position: unknown, thickness: unknown): FaceRuleMetrics | undefined => {
    const offset = em(position), weight = em(thickness);
    return offset !== undefined && weight !== undefined && weight > 0 ? { offset: -offset, thickness: weight } : undefined;
  };
  const script = (size: unknown, shift: unknown): FaceScriptMetrics | undefined => {
    const scale = em(size), rise = em(shift);
    return scale !== undefined && rise !== undefined && scale > 0 ? { size: scale, shift: rise } : undefined;
  };
  const underline = rule(t.post?.underlinePosition, t.post?.underlineThickness);
  const strikethrough = rule(t.os2?.yStrikeoutPosition, t.os2?.yStrikeoutSize);
  const superscript = script(t.os2?.ySuperscriptYSize, t.os2?.ySuperscriptYOffset);
  const sub = t.os2?.ySubscriptYOffset;
  const subscript = script(t.os2?.ySubscriptYSize, isFiniteNumber(sub) ? -sub : sub);
  const vertical = verticalMetricsFromTables(t);
  if (vertical) { out.ascent = vertical.ascent; out.descent = vertical.descent; }
  if (underline) out.underline = underline;
  if (strikethrough) out.strikethrough = strikethrough;
  if (superscript) out.superscript = superscript;
  if (subscript) out.subscript = subscript;
  const xHeight = t.os2?.sxHeight;
  const capHeight = t.os2?.sCapHeight;
  const x = em(xHeight), cap = em(capHeight);
  if (x !== undefined && x > 0) out.xHeight = x;
  if (cap !== undefined && cap > 0) out.capHeight = cap;
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * Validate an atlas JSON's `faceMetrics` block. Absent is fine. Present and
 * malformed throws, naming the entry.
 */
export function parseFaceMetrics(raw: unknown): FaceMetrics | undefined {
  if (raw === undefined) return undefined;
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new Error('parseBmFont: faceMetrics must be an object');
  const r = raw as Record<string, unknown>;
  const out: Record<string, FaceRuleMetrics | FaceScriptMetrics | number> = {};
  if (r.ascent !== undefined || r.descent !== undefined) {
    if (!isFiniteNumber(r.ascent) || !isFiniteNumber(r.descent) || r.ascent + r.descent <= 0) {
      throw new Error('parseBmFont: malformed faceMetrics.ascent/descent');
    }
    out.ascent = r.ascent;
    out.descent = r.descent;
  }
  type Field = 'offset' | 'thickness' | 'size' | 'shift';
  const pair = (key: 'underline' | 'strikethrough' | 'superscript' | 'subscript', a: Field, b: Field, positive: Field): void => {
    const v = r[key];
    if (v === undefined) return;
    const e = v as Record<string, unknown> | null;
    if (typeof e !== 'object' || e === null || Array.isArray(e) || !isFiniteNumber(e[a]) || !isFiniteNumber(e[b]) || (e[positive] as number) <= 0) {
      throw new Error(`parseBmFont: malformed faceMetrics.${key}`);
    }
    out[key] = { [a]: e[a], [b]: e[b] } as unknown as FaceRuleMetrics | FaceScriptMetrics;
  };
  pair('underline', 'offset', 'thickness', 'thickness');
  pair('strikethrough', 'offset', 'thickness', 'thickness');
  pair('superscript', 'size', 'shift', 'size');
  pair('subscript', 'size', 'shift', 'size');
  for (const key of ['xHeight', 'capHeight'] as const) {
    const v = r[key];
    if (v === undefined) continue;
    if (!isFiniteNumber(v) || v <= 0) throw new Error(`parseBmFont: malformed faceMetrics.${key}`);
    out[key] = v;
  }
  return Object.keys(out).length > 0 ? (out as FaceMetrics) : undefined;
}

export function verticalPair(metrics: FaceMetrics | undefined): { readonly ascent: number; readonly descent: number } | undefined {
  if (metrics?.ascent === undefined || metrics.descent === undefined) return undefined;
  return { ascent: metrics.ascent, descent: metrics.descent };
}

/**
 * The metrics of the face serving a resolved run. Canvas faces provide the
 * vertical metrics the rasterizer measured.
 */
export function faceMetricsOf(result: {
  readonly entry: { readonly font: { readonly faceMetrics?: FaceMetrics } } | null;
  readonly outlineFace?: { readonly faceMetrics?: FaceMetrics };
  readonly dynamicFace?: { readonly font: { readonly faceMetrics?: FaceMetrics } };
}): FaceMetrics | undefined {
  return result.outlineFace?.faceMetrics ?? result.entry?.font.faceMetrics ?? result.dynamicFace?.font.faceMetrics;
}
