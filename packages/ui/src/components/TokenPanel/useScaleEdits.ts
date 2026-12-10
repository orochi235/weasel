import { useRef } from 'react';
import { deepEqual } from '@weasel-js/registry';
import type { Thumb } from '../Slider';
import {
  generatedAmounts,
  NUMBER_FORMAT,
  type OnTokenChange,
  roundFit,
  shownAlike,
  type TokenEntry,
  type TokenScale,
} from './tokenTypes';

/** The least change a refit factor holds. */
const FACTOR_PLACE = 10 ** -NUMBER_FORMAT.maximumFractionDigits;

/** A scale step's thumb, which carries its token's name through the Slider. */
export interface StepThumb extends Thumb {
  token: string;
}

/** A gesture's start: each step as it stood, by name, and what the gesture has written since. */
interface Gesture {
  steps: Map<string, { entry: TokenEntry; thumb: number; amount: number }>;
  generator?: TokenScale;
  /** Whether every shown step stood where the generator puts it. */
  generated: boolean;
  /** The steps it has moved, and of those the ones it wrote as token edits. */
  moved: Set<string>;
  touched: Set<string>;
  refit: boolean;
  /** What it has previewed, last value per step and the rule last sent, for its release to commit. */
  sent: Map<string, string | null>;
  rule?: TokenScale;
}

/** What a scale's slider previews while it drags, and is told of a drag abandoned; see `TokenPanelProps`. */
export interface ScaleDragCallbacks {
  onInput?: OnTokenChange;
  onScaleInput?: (group: string, scale: TokenScale) => void;
  onCancel?: () => void;
}

/** What a scale's slider edits: its steps as they stand, and where an edit to one goes. */
export interface ScaleEditArgs extends ScaleDragCallbacks {
  group: string;
  tokens: readonly TokenEntry[];
  amounts: readonly number[];
  thumbs: readonly StepThumb[];
  unit: string;
  /** An amount rounded to the places the slider writes. */
  round: (n: number) => number;
  /** The least amount those places can move a step by. */
  finest: number;
  generator?: TokenScale;
  onChange: OnTokenChange;
  onScaleChange?: (group: string, scale: TokenScale) => void;
}

/**
 * A scale slider's gestures: each begins at a press (or a key's first edit), writes the steps its thumbs move as
 * token edits or a refit of the generator's factors, and on a cancel puts back what it wrote. Given `onInput`, what
 * it writes is a preview, and its end commits what the previews left, once; without it, each write is a commit.
 */
export function useScaleEdits(a: ScaleEditArgs) {
  const { tokens, amounts, thumbs, unit, round, finest, generator, onScaleChange, onCancel } = a;
  const factors = generator?.rule.kind === 'factors' && onScaleChange ? generator.rule.factors : null;
  // What the gesture began from, so Escape can put back each step it wrote and the rule it refit.
  const pressed = useRef<Gesture | null>(null);
  const begin = (): Gesture => ({
    steps: new Map(tokens.map((t, i) => [t.name, { entry: t, thumb: thumbs[i]!.value, amount: amounts[i]! }])),
    generator,
    // A factor drag regenerates every step, so it is the way only while each shown step is the one its rule gives.
    generated:
      generator !== undefined &&
      generatedAmounts(generator).every((made, i) => {
        const at = tokens.findIndex((t) => t.name === generator.tokens[i]);
        return at < 0 || (made !== undefined && shownAlike(amounts[at]!, made));
      }),
    moved: new Set(),
    touched: new Set(),
    refit: false,
    sent: new Map(),
  });
  const { put, putRule } = sender(a);
  // Each named step as the gesture found it: its override dropped, or its own put back.
  const restore = (was: Gesture, names: Iterable<string>) => {
    for (const name of names) {
      const entry = was.steps.get(name)?.entry;
      if (entry) put(was, name, entry.overridden ? entry.value : null);
    }
  };
  // A consumer regenerates a refit scale's steps as overrides, so the rule put back puts back their own state too.
  const restoreRule = (was: Gesture) => {
    if (!was.generator) return;
    putRule(was, was.generator);
    restore(was, was.generator.tokens);
  };
  const commit = (next: StepThumb[]) => {
    const was = (pressed.current ??= begin());
    let fitted = was.generated ? factors : null;
    const startFactors = was.generator?.rule.kind === 'factors' ? was.generator.rule.factors : null;
    for (const thumb of next) {
      // A thumb the gesture has not moved comes back as it was at the press, though the host may have moved or
      // reordered its step since; and its amount may not survive `round`.
      const from = was.steps.get(thumb.token);
      if (!from || (thumb.value === from.thumb && !was.moved.has(thumb.token))) continue;
      was.moved.add(thumb.token);
      const i = tokens.findIndex((t) => t.name === thumb.token);
      const amount = round(2 ** thumb.value);
      if (i < 0 || amount === amounts[i] || amount <= 0) continue;
      const home = thumb.value === from.thumb || amount === from.amount;
      const at = generator ? generator.tokens.indexOf(thumb.token) : -1;
      // Back at its start, a step takes back its own factor, which may hold more places than a refit keeps.
      const own = home ? startFactors?.[at] : undefined;
      const factor = generator && generator.base > 0 ? (own ?? roundFit(amount / generator.base)) : 0;
      // A factor reaches the dragged amount only from a positive base, only for a step it has an entry for, and only
      // when it does not round away to nothing.
      if (fitted && factor > 0 && at >= 0 && at < fitted.length) {
        fitted = fitted.map((f, j) => (j === at ? factor : f));
      } else if (home) {
        // Back where it began: the step it wrote goes back to what it was, override or none.
        if (was.touched.delete(thumb.token)) put(was, thumb.token, from.entry.overridden ? from.entry.value : null);
      } else {
        was.touched.add(thumb.token);
        put(was, thumb.token, `${amount}${unit}`);
      }
    }
    if (fitted !== factors && fitted && generator) {
      was.refit = true;
      const back = startFactors?.length === fitted.length && fitted.every((f, j) => f === startFactors[j]);
      if (back) restoreRule(was);
      else putRule(was, { ...generator, rule: { kind: 'factors', factors: fitted } });
    }
  };
  /** Where an arrow key takes a thumb: by the least amount the step's edit can tell apart, a factor's places on a
   *  factor edit, and nowhere when that would round the step the wrong way or to nothing. */
  const keyStep = (thumb: StepThumb, steps: number): number => {
    const now = 2 ** thumb.value;
    const at = generator ? generator.tokens.indexOf(thumb.token) : -1;
    const base = generator?.base ?? 0;
    const byFactor = !!factors && base > 0 && at >= 0 && at < factors.length && (pressed.current ?? begin()).generated;
    const written = (n: number) => (byFactor ? roundFit(n / base) : n);
    const by = byFactor ? Math.max(finest, base * FACTOR_PLACE) : finest;
    for (let k = 1; k <= 3; k++) {
      const amount = round(now + steps * k * by);
      if (amount <= 0 || Math.sign(amount - now) !== Math.sign(steps)) break;
      if (written(amount) !== written(now)) return Math.log2(amount);
    }
    return thumb.value;
  };
  const cancel = () => {
    const was = pressed.current;
    pressed.current = null;
    if (!was) return;
    restore(was, was.touched);
    if (was.refit) restoreRule(was);
    onCancel?.();
  };
  const end = () => {
    const was = pressed.current;
    pressed.current = null;
    if (was && a.onInput) settle(a, was);
  };
  return {
    /** Start a gesture from the steps as they stand. */
    begin: () => {
      pressed.current = begin();
    },
    commit,
    keyStep,
    cancel,
    /** End the gesture, keeping what it wrote. */
    end,
  };
}

/** Where a gesture's writes go: a preview where the host takes one, else a commit; each noted on the gesture. */
function sender({ group, onChange, onScaleChange, onInput, onScaleInput }: ScaleEditArgs) {
  return {
    put: (was: Gesture, name: string, value: string | null) => {
      was.sent.set(name, value);
      (onInput ?? onChange)(name, value);
    },
    putRule: (was: Gesture, scale: TokenScale) => {
      was.rule = scale;
      (onInput ? onScaleInput : onScaleChange)?.(group, scale);
    },
  };
}

/** The previews gesture `was` left, committed once: its rule first, since a host regenerates the steps from it, then
 *  each step it left other than as it found it. */
function settle({ group, onChange, onScaleChange }: ScaleEditArgs, was: Gesture): void {
  if (was.rule && was.generator && !deepEqual(was.rule, was.generator)) onScaleChange?.(group, was.rule);
  for (const [name, value] of was.sent) {
    const entry = was.steps.get(name)?.entry;
    if (!entry || value !== (entry.overridden ? entry.value : null)) onChange(name, value);
  }
}
