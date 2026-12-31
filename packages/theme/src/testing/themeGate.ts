import { enumerateAxisChoices, axisChoiceKey } from '../model/axes.ts';
import type { ThemeDefinition } from '../model/definition.ts';
import { tryParseColor } from '@weasel-js/paint';
import { contrastOver, type Rgba } from './computedColor.ts';
import { derive } from '../engine/derivation/derive.ts';
import type { Lookup } from '../engine/settling/merge.ts';
import { resolveOwnTokens, themeAxes } from '../model/resolveTheme.ts';
import type { Theme } from '../model/theme.ts';
import { GRADE_TOKENS, GRADES } from '../values/appearance.ts';
import { readCssNumber } from '../values/cssNumber.ts';
import { expandVars } from '../values/boxShadow.ts';
import { readCurrentColor } from '../values/currentColor.ts';

/** Text, or a line, that has to read on every ground it is drawn on. Names are tokens, without the prefix. */
export interface Pairing {
  readonly text: string;
  readonly on: readonly string[];
  /** WCAG ratio: 4.5 for text, 3 for a line that has to be seen. */
  readonly min: number;
  /** Emphasis steps drawn in `text` at a lower alpha, which have to clear `min` too. */
  readonly steps?: readonly string[];
}

const ON_SURFACES = ['surface', 'surface-raised', 'surface-sunken', 'surface-popover'];

/**
 * What the built-in theme's text and lines are held to, and all it is held to: its colors are a
 * design decision, not to be changed to clear a ratio in {@link TEXT_PAIRINGS}.
 */
export const BUILT_IN_PAIRINGS: readonly Pairing[] = [
  { text: 'fg', on: ON_SURFACES, min: 4.5, steps: ['fg-muted', 'fg-subtle'] },
  { text: 'fg-on-accent', on: ['accent'], min: 4.5, steps: ['fg-muted-on-accent', 'fg-subtle-on-accent'] },
  { text: 'secondary-fg', on: ['surface'], min: 4.5 },
  { text: 'border-strong', on: ON_SURFACES, min: 3 },
];

/**
 * {@link BUILT_IN_PAIRINGS} and more: the hover fill under on-accent text, and
 * the accent, status and code colors as text on every surface. The built-in
 * theme is not held to the additions; a theme written since is.
 */
export const TEXT_PAIRINGS: readonly Pairing[] = [
  { text: 'fg', on: ON_SURFACES, min: 4.5, steps: ['fg-muted', 'fg-subtle'] },
  { text: 'fg-on-accent', on: ['accent', 'accent-hover'], min: 4.5, steps: ['fg-muted-on-accent', 'fg-subtle-on-accent'] },
  ...['accent-fg', 'secondary-fg', ...GRADES.map((g) => GRADE_TOKENS[g].replace('--wzl-', ''))].map((text) => ({ text, on: ON_SURFACES, min: 4.5 })),
  ...['keyword', 'string', 'number', 'constant', 'property', 'name'].map((k) => ({ text: `code-${k}`, on: ON_SURFACES, min: 4.5 })),
  { text: 'border-strong', on: ON_SURFACES, min: 3 },
];

const RANKS = ['2xs', 'xs', 'sm', 'md', 'lg', 'xl'];

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/**
 * Everything wrong with `theme` across every mode and density it resolves at:
 * issues from deriving `definition`, a pairing short of its ratio, a paired
 * token that is not a solid color, and two ranks of the type ramp on one size.
 * A value is read with its `var()`s followed, as a browser reads it. A reference
 * that cannot be followed is reported where it fails, and the other selections
 * are still checked. Empty when the theme clears the gate.
 */
export function gateFailures(theme: Theme, definition: ThemeDefinition, lookup: Lookup, pairings: readonly Pairing[]): string[] {
  const axes = themeAxes(theme);
  const out: string[] = [];
  for (const selection of enumerateAxisChoices(axes)) {
    const at = axisChoiceKey(axes, selection);
    // A dangling or looping reference throws from both: it is reported once, and only what needs the tokens is skipped.
    let fault: string | undefined;
    try {
      for (const issue of derive(definition, selection, lookup).issues) out.push(`${at}: ${JSON.stringify(issue)}`);
    } catch (error) {
      fault = messageOf(error);
      out.push(`${at}: ${fault}`);
    }
    let tokens: Readonly<Record<string, string>>;
    try {
      tokens = resolveOwnTokens(theme, selection);
    } catch (error) {
      if (fault === undefined) out.push(`${at}: ${messageOf(error)}`);
      continue;
    }
    /** `name`'s value with every `var()` in it followed over the same selection's tokens, or `undefined`, with the
     *  failure reported, where one cannot be. */
    const expanded = (name: string): { value: string | undefined; css: string | undefined } | undefined => {
      const value = tokens[`--wzl-${name}`];
      if (value === undefined) return { value, css: value };
      try {
        return { value, css: expandVars(value, tokens) };
      } catch (error) {
        out.push(`${at}: ${name} is ${value}, which cannot be followed: ${messageOf(error)}`);
        return undefined;
      }
    };
    const solid = (name: string): Rgba | undefined => {
      const read = expanded(name);
      if (!read) return undefined;
      const rgba = read.css === undefined ? null : tryParseColor(read.css);
      if (rgba && rgba[3] === 1) return [rgba[0] * 255, rgba[1] * 255, rgba[2] * 255, 1];
      out.push(`${at}: ${name} is ${read.value}, not a solid color`);
      return undefined;
    };
    for (const { text, on, min, steps = [] } of pairings) {
      const ink = solid(text);
      if (!ink) continue;
      for (const groundName of on) {
        const ground = solid(groundName);
        if (!ground) continue;
        const check = (label: string, alpha: number) => {
          const ratio = contrastOver([ink[0], ink[1], ink[2], alpha], ground);
          if (ratio < min) out.push(`${at}: ${label} on ${groundName} is ${ratio.toFixed(2)}:1, under ${min}:1`);
        };
        check(text, 1);
        for (const step of steps) {
          const held = expanded(step);
          if (!held) continue;
          const read = held.css === undefined ? null : readCurrentColor(held.css);
          if (!read) out.push(`${at}: ${step} is ${held.value}, not an alpha step of the text color`);
          else check(step, read.alpha);
        }
      }
    }

    const sizes: number[] = [];
    for (const rank of RANKS) {
      const held = expanded(`font-size-${rank}`);
      if (!held) continue;
      const read = held.css === undefined ? undefined : readCssNumber(held.css);
      if (read?.unit === 'px') sizes.push(read.value);
      else out.push(`${at}: font-size-${rank} is ${held.value}, not a px length`);
    }
    if (sizes.length === RANKS.length && new Set(sizes).size !== sizes.length) {
      out.push(`${at}: the type ramp repeats a size: ${RANKS.map((r) => tokens[`--wzl-font-size-${r}`]).join(' ')}`);
    }
  }
  return out;
}
