import { useLayoutEffect, useRef, useState } from 'react';
import { maxOf, minOf } from '@weasel-js/geom';
import { deepEqual, getOwn } from '@weasel-js/registry';
import type { Edit, EditPart } from '@weasel-js/ui-input';
import { useControlEdits } from '../../useControlEdits';
import type { Thumb } from '../Slider';
import type { AmountGrid } from './amountGrid';
import {
  factorFor,
  generatedAmounts,
  type OnTokenChange,
  shownAlike,
  splitUnit,
  standsIn,
  type TokenChange,
  type TokenEntry,
  type TokenScale,
} from './tokenTypes';

/** A scale step's thumb, its `id` the token's name. */
export type StepThumb = Thumb & { id: string };

/** What a scale's slider previews while it drags, and is told of a drag abandoned; see `TokenPanelProps`. Each preview
 *  callback is told only of its own part: `onScaleInput` of the rule, with `steps`, the generated steps' state at the
 *  drag's start, when the rule is back where the drag began; `onInput` of the step's override. */
export interface ScaleDragCallbacks {
  onInput?: OnTokenChange;
  onScaleInput?: (group: string, scale: TokenScale, steps?: readonly TokenChange[]) => void;
  onCancel?: () => void;
}

/** What a scale's slider edits: its steps as they stand, and where an edit to one goes. */
export interface ScaleEditArgs extends ScaleDragCallbacks {
  group: string;
  tokens: readonly TokenEntry[];
  /** The group's tokens across the panel, which a rule's edit regenerates with these. */
  panelTokens: readonly TokenEntry[];
  amounts: readonly number[];
  unit: string;
  /** What the slider writes for the steps as they now stand, which an edit holds still while it runs. */
  grid: AmountGrid;
  generator?: TokenScale;
  onChange: OnTokenChange;
  onScaleChange?: (group: string, scale: TokenScale) => void;
}

/** A scale as its slider edits it: each step's override, null where it has none, the rule the rest follow, and the
 *  unit its track is in. */
interface ScaleState {
  overrides: Record<string, string | null>;
  rule: TokenScale | undefined;
  unit: string;
}

/** A step's place in a scale: its override, and its factor where a `factors` rule gives it one. A drag moves one of them. */
interface StepPart {
  override: string | null;
  factor: number | undefined;
}

/** The scale as a gesture found it, the step it moves, and what it last told the host. */
interface Gesture {
  edit: Edit<StepPart> | null;
  name: string;
  amount: number;
  thumb: number;
  start: ScaleState;
  told: ScaleState;
  byFactor: boolean;
  grid: AmountGrid;
  /** The unit the track was in, which a pointer's place on it means amounts in. */
  unit: string;
  /** Whether the last input told the host anything, and what it left this to draw, until the host answers. */
  echoes: boolean;
  draft: StepPart | null;
}

const factorsOf = (scale: TokenScale | undefined): readonly number[] | null => (scale?.rule.kind === 'factors' ? scale.rule.factors : null);

/** Step `name`'s factor, where a `factors` rule gives it one. */
const factorAt = ({ rule }: ScaleState, name: string): number | undefined => factorsOf(rule)?.[rule!.tokens.indexOf(name)];

/** Step `name`'s own value, or null where it has none. */
const overrideOf = ({ overrides }: ScaleState, name: string): string | null => getOwn(overrides, name) ?? null;

/** Whether `name`'s factor can be edited: a `factors` rule gives it one, on a positive base. */
const hasFactor = (scale: ScaleState, name: string): boolean => factorAt(scale, name) !== undefined && scale.rule!.base > 0;

/** Step `name` as one edit moves it. An edit of its factor is over once the host's rule gives it none to edit, and any
 *  edit once the host puts the scale in a unit other than `unit`, the one the edit began in. */
function stepPart(name: string, byFactor = false, unit?: string): EditPart<ScaleState, StepPart> {
  return {
    read: (scale) =>
      Object.hasOwn(scale.overrides, name) && (!byFactor || hasFactor(scale, name)) && (unit === undefined || scale.unit === unit)
        ? { override: scale.overrides[name]!, factor: factorAt(scale, name) }
        : undefined,
    write: ({ overrides, rule, unit: now }, { override, factor }) => {
      const factors = factorsOf(rule);
      const at = rule?.tokens.indexOf(name) ?? -1;
      return {
        unit: now,
        overrides: { ...overrides, [name]: override },
        rule: rule && factors && factor !== undefined && factors[at] !== undefined && factors[at] !== factor
          ? { ...rule, rule: { kind: 'factors', factors: factors.map((f, i) => (i === at ? factor : f)) } }
          : rule,
      };
    },
  };
}

/** Whether every step the panel holds stands, in `unit`, where the rule puts it. A factor drag regenerates every step, so
 *  it is the way only then. */
function isGenerated(rule: TokenScale, tokens: readonly TokenEntry[], unit: string): boolean {
  return generatedAmounts(rule).every((made, i) => {
    const token = tokens.find((t) => t.name === rule.tokens[i]);
    if (!token) return true;
    const held = splitUnit(token.value);
    return made !== undefined && held !== null && standsIn(held, unit) && shownAlike(held.amount, made);
  });
}

/** The step as a thumb at `at` puts it: its factor on `base` where the gesture edits the factor, one that regenerates
 *  the amount on the grid the pointer chose, else its override. */
function placed(was: Gesture, at: number, base: number): StepPart {
  const start = stepPart(was.name).read(was.start)!;
  const amount = was.grid.round(2 ** at);
  if (at === was.thumb || amount === was.amount) return start;
  // A rule the host replaced with no positive base ends the edit at the next sync, so nothing changes meanwhile.
  if (was.byFactor) return base > 0 ? { ...start, factor: factorFor(amount, base) } : start;
  return { ...start, override: `${amount}${was.unit}` };
}

/** Where `steps` arrow keys take a thumb at `at`: by the least amount the grid writes, and nowhere when that would
 *  round the step the wrong way or leave it where it is. */
function steppedBy(at: number, steps: number, grid: AmountGrid): number {
  const now = 2 ** at;
  for (let k = 1; k <= 3; k++) {
    const amount = grid.round(now + steps * k * grid.finest);
    if (Math.sign(amount - now) !== Math.sign(steps)) break;
    if (amount !== now) return Math.log2(amount);
  }
  return at;
}

/**
 * A scale slider's edits, each of the one step its thumb moves: an override of that token, or its factor while the rule
 * generates every step. `amounts` is what to draw and `range` the track's ends, held still through an edit, since a
 * range that followed the thumbs would move the track under the pointer.
 */
export function useScaleEdits(a: ScaleEditArgs) {
  const { group, tokens, panelTokens, amounts, unit, grid, generator, onChange, onScaleChange } = a;
  const gesture = useRef<Gesture | null>(null);
  const value: ScaleState = { overrides: Object.fromEntries(panelTokens.map((t) => [t.name, t.overridden ? t.value : null])), rule: generator, unit };
  /** Tells the host of the parts of `next` it has a preview callback for. */
  const preview = (next: ScaleState): void => {
    const was = gesture.current!;
    const { start, told, name } = was;
    was.told = next;
    const factor = factorAt(next, name);
    const override = overrideOf(next, name);
    if (a.onScaleInput && factor !== factorAt(told, name)) {
      was.echoes = true;
      if (factor !== factorAt(start, name)) {
        a.onScaleInput(group, next.rule!);
      } else {
        // A host regenerates a refit scale's steps as overrides, so the rule put back carries their own state with it.
        const steps = next.rule!.tokens.filter((step) => Object.hasOwn(start.overrides, step));
        a.onScaleInput(group, next.rule!, steps.map((step) => ({ name: step, value: step === name ? override : overrideOf(start, step) })));
        return;
      }
    }
    if (a.onInput && override !== overrideOf(told, name)) {
      was.echoes = true;
      a.onInput([{ name, value: override }]);
    }
  };
  const commit = (next: ScaleState): void => {
    const { start, name } = gesture.current!;
    // The rule first, since a host regenerates the steps from it.
    if (factorAt(next, name) !== factorAt(start, name)) onScaleChange?.(group, next.rule!);
    const override = overrideOf(next, name);
    if (override !== overrideOf(start, name)) onChange([{ name, value: override }]);
  };
  const { shown, edits } = useControlEdits<ScaleState>(value, { onInput: preview, onChange: commit, onCancel: a.onCancel });

  const base = generator?.base ?? 0;
  /** Whether an edit goes to the rule's factors rather than to one step. */
  const byFactors = (): boolean => onScaleChange !== undefined && generator !== undefined && isGenerated(generator, panelTokens, unit);

  const [held, setHeld] = useState<Gesture | null>(null);
  /** Previews `step`, drawing it here where it changes a part the host has no preview callback for. */
  const input = (was: Gesture, step: StepPart): void => {
    const start = stepPart(was.name).read(was.start)!;
    was.draft = null;
    was.echoes = false;
    was.edit?.input(step);
    if ((step.factor === start.factor || a.onScaleInput) && (step.override === start.override || a.onInput)) return;
    was.edit?.draft(step);
    if (was.echoes) was.draft = step;
  };
  // The host's answer to the part it was told of would otherwise take the draft of the other down.
  useLayoutEffect(() => {
    const was = gesture.current;
    if (!was?.draft || !was.edit?.open || deepEqual(was.edit.now(), was.draft)) return;
    const { draft } = was;
    was.draft = null;
    was.edit.draft(draft);
  });

  // Held through an edit: its previews come back as steps that could be written more coarsely.
  const running = held?.edit?.open ? held.grid : null;
  // A drafted factor draws as the rule generates it, so the draft and the commit are one computation.
  const drawn = tokens.map((token, i) => {
    const override = overrideOf(shown, token.name);
    if (override && override !== overrideOf(value, token.name)) return splitUnit(override)?.amount ?? amounts[i]!;
    const factor = factorAt(shown, token.name);
    return factor === undefined || factor === factorAt(value, token.name) ? amounts[i]! : shown.rule!.base * factor;
  });
  // A drag cannot take its thumb off the held range, so it grows only to keep a step the host moved on the track.
  const [least, greatest] = running ? [minOf([running.ends[0], ...amounts]), maxOf([running.ends[1], ...amounts])] : grid.ends;
  const range = [Math.log2(least), Math.log2(greatest)] as const;

  /** The step the slider's list moves, as its edit has it. */
  const moved = (next: readonly StepThumb[]): StepPart | null => {
    if (gesture.current === null) {
      const i = tokens.findIndex((t, j) => next.some((thumb) => thumb.id === t.name && thumb.value !== Math.log2(drawn[j]!)));
      if (i < 0) return null;
      const name = tokens[i]!.name;
      // Settled once, so no amount the drag reaches turns an edit of the factor into an override, or back.
      const byFactor = byFactors() && hasFactor(value, name);
      gesture.current = {
        edit: null, name, amount: amounts[i]!, thumb: Math.log2(amounts[i]!), start: value, told: value,
        byFactor, grid, unit, echoes: false, draft: null,
      };
      // A new unit ends the edit: a place on the old track means nothing in it. The closed edit stays the gesture's
      // until release, so the press opens no other.
      gesture.current.edit = edits.begin(stepPart(name, byFactor, unit));
      setHeld(gesture.current);
    }
    const thumb = next.find((t) => t.id === gesture.current!.name);
    return thumb ? placed(gesture.current, thumb.value, base) : null;
  };

  return {
    amounts: drawn,
    range,
    keyStep: (thumb: StepThumb, steps: number): number => steppedBy(thumb.value, steps, grid),
    onInput: (next: StepThumb[]): void => {
      const step = moved(next);
      const was = gesture.current;
      if (step && was && !(was.edit?.open && deepEqual(step, was.edit.now()))) input(was, step);
    },
    onChange: (next: StepThumb[]): void => {
      const step = moved(next);
      if (step) gesture.current?.edit?.commit(step);
      else gesture.current?.edit?.cancel();
      gesture.current = null;
    },
    onCancel: (): void => {
      gesture.current?.edit?.cancel();
      gesture.current = null;
    },
  };
}
