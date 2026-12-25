/**
 * Character controls for a text edit in progress: the adapter between the
 * `CHARACTER_OPTIONS` schema and a range — a `RangeStyle` in, a
 * `RunStylePatch` out. Whether the patch lands on the runs under a selection
 * or is armed for the next character typed at a collapsed caret is the caller's.
 *
 * `MIXED` becomes a path in the bar's `mixed` set, so each control shows its
 * own indeterminate presentation.
 */
import {
  isSolidPaint, paintWithColor, resolveFill, resolveScreenLength, rgbaToHex, tryParseColor, type ScreenLength,
} from '@weasel-js/paint';
import { MIXED } from '@weasel-js/registry';
import { numericWeight, SCRIPT_METRICS, scriptMetricsFor } from '@weasel-js/text';
import { CHARACTER_OPTIONS } from './characterSchema';
import type { RangeStyle, RunStylePatch, StyledRun } from '@weasel-js/text';
import { ToolOptionsBar } from '@weasel-js/ui/components/ToolOptionsBar';
import { isOwnedOverlay, OverlayOwner } from '@weasel-js/ui/portal-host';
import type { ReactNode } from 'react';

/** Props for {@link CharacterOptions}. */
export interface CharacterOptionsProps {
  /** Styling to display. `MIXED` at a key means the sources disagree there.
   *  Absent or `null` renders no bar, unless `children` gives it a tenant. */
  value?: RangeStyle | null;
  /** Apply a styling change. One call per completed edit. */
  onChange: (patch: RunStylePatch) => void;
  /** Tenants of the bar that are not character styling, e.g. loupe controls. */
  children?: ReactNode;
  className?: string;
}

const CHROME_CLASS = 'wzl-character-options';
/** The owner the bar's overlays carry (`OverlayOwner`), so its portaled popovers are told from unrelated ones. */
const OVERLAY_OWNER = 'wzl-character-options';

/**
 * Is `el` part of a `CharacterOptions` bar, or of a kit popover one of its
 * controls or its `children` opened? Pass it as `useTextEdit`'s `isEditorChrome`,
 * so using the bar does not end the edit it styles. Any other menu or dialog
 * is not the bar's; a host that keeps the edit open through one adds its own
 * condition to `isEditorChrome`.
 */
export function isCharacterChrome(el: Element): boolean {
  // A popover renders in a portal under <body>, outside the bar's subtree, and carries the bar's owner mark.
  return el.closest(`.${CHROME_CLASS}`) !== null || isOwnedOverlay(el, OVERLAY_OWNER);
}

/** The keys the schema draws, in the order it declares them. */
type StyleKey = keyof typeof CHARACTER_OPTIONS.children;

/**
 * The strip of character controls for a text edit in progress. Wire it to
 * `useTextEdit`: `value` takes `effectiveStyle`, `onChange` takes
 * `applyStyleToSelection`, and {@link isCharacterChrome} goes in as
 * `isEditorChrome`.
 */
export function CharacterOptions({ value, onChange, children, className }: CharacterOptionsProps) {
  const editing = value != null;
  return (
    <OverlayOwner owner={OVERLAY_OWNER}>
      <ToolOptionsBar
        className={className ? `${CHROME_CLASS} ${className}` : CHROME_CLASS}
        label={editing ? 'Text' : undefined}
        schema={editing ? CHARACTER_OPTIONS : undefined}
        values={editing ? characterValues(value) : undefined}
        mixed={editing ? characterMixed(value) : undefined}
        onChange={(path, next) => onChange(characterPatch(path, next, value))}
      >
        {children}
      </ToolOptionsBar>
    </OverlayOwner>
  );
}

/** One control's edit as a run patch. Only `fill` needs shaping: the schema
 *  draws a color and a chip for none, and a run's fill is a record holding
 *  a `Paint`, or `null`. Turning the chip off fills with the color the field shows beside it. */
function characterPatch(path: string, value: unknown, style: RangeStyle | null | undefined): RunStylePatch {
  if (path === 'fill') {
    const prev = style?.fill === MIXED ? undefined : resolveFill(style?.fill)?.paint;
    return { fill: { paint: paintWithColor(isSolidPaint(prev) ? prev : undefined, value as string) } satisfies StyledRun['fill'] };
  }
  if (path === 'noFill') {
    return { fill: value === true ? null : { paint: { color: CHARACTER_OPTIONS.children.fill.default } } };
  }
  return { [path]: value } as RunStylePatch;
}

/**
 * A range's styling as the bar's value map.
 *
 * Sizes are `ScreenLength`, and the strip edits world units, so a `{ px }`
 * size shows its pixel count and commits back as a plain number — editing one
 * converts it. `script` is a preset over `baselineShift` / `fontScale`, so a
 * range that names it and not them shows the preset's shift and scale, as
 * `resolveRuns` does — and no value where its runs' faces differ, since each
 * run then takes its own face's preset.
 */
function characterValues(style: RangeStyle): Record<string, unknown> {
  const preset = scriptPreset(style);
  const known = preset === MIXED ? undefined : preset;
  return {
    ...pick(style),
    fontSize: worldSize(style.fontSize),
    letterSpacing: worldSize(style.letterSpacing),
    baselineShift: style.baselineShift ?? known?.shift,
    fontScale: style.fontScale ?? known?.size,
    fill: solidFill(style.fill),
    noFill: style.fill !== MIXED && resolveFill(style.fill) === null,
  };
}

/** The preset the range's `script` gives its shift and scale: `undefined` for no super or sub script, the face's
 *  own for one face, the kit defaults when no family is named, and `MIXED` when the runs' faces — family, weight,
 *  or slant — differ, since the renderer then takes each run's preset from its own face. */
function scriptPreset(style: RangeStyle): (typeof SCRIPT_METRICS)['super'] | typeof MIXED | undefined {
  const script = style.script;
  if (script !== 'super' && script !== 'sub') return undefined;
  const { fontFamily, fontWeight, bold, italic } = style;
  if (fontFamily === MIXED || fontWeight === MIXED || italic === MIXED) return MIXED;
  if (fontWeight === undefined && bold === MIXED) return MIXED;
  if (fontFamily === undefined) return SCRIPT_METRICS[script];
  const weight = fontWeight !== undefined ? numericWeight(fontWeight) : bold === true ? 700 : 400;
  return scriptMetricsFor(fontFamily, weight, italic === true ? 'italic' : 'normal')[script];
}

/** The paths whose sources disagree — every `MIXED` key, plus a fill with no
 *  single color to show, and `noFill` when the fill is mixed, since that can mean some runs are unfilled. */
function characterMixed(style: RangeStyle): Set<string> {
  const out = new Set<string>();
  for (const key of Object.keys(CHARACTER_OPTIONS.children) as StyleKey[]) {
    if (style[key as keyof RangeStyle] === MIXED) out.add(key);
  }
  // A gradient or pattern fill gets the same indeterminate treatment as a
  // mixed range, rather than a swatch claiming the text is some solid color.
  // The tag is checked as well as the key: a tile paint carries a `color` too.
  // A script preset the runs' faces disagree on leaves the shift and scale the range does not state mixed.
  if (scriptPreset(style) === MIXED) {
    if (style.baselineShift === undefined) out.add('baselineShift');
    if (style.fontScale === undefined) out.add('fontScale');
  }
  const fill = style.fill;
  if (fill === MIXED) out.add('noFill');
  if (fill !== MIXED && resolveFill(fill) !== null && solidFill(fill) === undefined) out.add('fill');
  return out;
}

/** Every key the schema draws that the range carries as-is. */
function pick(style: RangeStyle): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(CHARACTER_OPTIONS.children) as StyleKey[]) {
    const v = style[key as keyof RangeStyle];
    if (v !== undefined && v !== MIXED) out[key] = v;
  }
  return out;
}

function solidFill(fill: RangeStyle['fill']): string | undefined {
  if (fill === MIXED) return undefined;
  const paint = resolveFill(fill)?.paint;
  if (!isSolidPaint(paint)) return undefined;
  if (paint.opacity === undefined || paint.opacity === 1) return paint.color;
  // The swatch has one alpha to show: the color's own times the paint's opacity.
  const rgba = tryParseColor(paint.color);
  return rgba === null ? paint.color : rgbaToHex([rgba[0], rgba[1], rgba[2], rgba[3] * paint.opacity]);
}

function worldSize(v: ScreenLength | typeof MIXED | undefined): number | undefined {
  return v === undefined || v === MIXED ? undefined : resolveScreenLength(v, 1);
}
