/**
 * The color keys as actions: D resets the active paints, X swaps them, Shift+X swaps which has focus, and /
 * toggles the focused one to none. Each reads the `activePaints` dep and paints the selection, through the
 * `paintSelection` dep, with what it set, as a swatch button does.
 */
import type { PaintSlot } from '@weasel-js/paint';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs-schema';
import { pref } from '@weasel-js/prefs-schema';
import type { Action, ActionDeps, Contribution } from '@weasel-js/routing';
import { BETWEEN_GESTURES } from '@weasel-js/routing';
import { DEFAULT_ACTIVE_PAINTS, type ActivePaint, type ActivePaints } from './activePaints';
import type { PaintSelection } from './paintSelection';

declare module '@weasel-js/routing' {
  interface DepSchema {
    /** The active fill and stroke the color actions edit. `createActivePaintsContribution` publishes them. */
    activePaints?: ActivePaints;
    /** Paints the selection with the active paints a color action just set. */
    paintSelection?: PaintSelection;
  }
  interface ActionParamSchema {
    'color.reset': ColorResetParams;
    'color.toggleNone': ColorToggleNoneParams;
    'color.focus': ColorFocusParams;
  }
}

/** `color.reset`'s params: what it sets. A paint left out is the active paints' default. */
export type ColorResetParams = { fill?: ActivePaint; stroke?: ActivePaint };
/** `color.toggleNone`'s params: which paint it toggles. Default `'focused'`. */
export type ColorToggleNoneParams = { slot?: PaintSlot | 'focused' };
/** `color.focus`'s params: which paint takes focus. Default `'fill'`. */
export type ColorFocusParams = { slot?: PaintSlot };

const paintLeaf = (name: string, description: string, value: ActivePaint): PrefLeaf => ({
  kind: 'paint', name, description, alpha: true, default: value,
});

/** `color.reset`'s params as a form. */
export const COLOR_RESET_PARAMS: PrefGroup = pref.group('Reset colors', {
  fill: paintLeaf('Fill', 'The fill it resets to.', DEFAULT_ACTIVE_PAINTS.fill),
  stroke: paintLeaf('Stroke', 'The stroke it resets to.', DEFAULT_ACTIVE_PAINTS.stroke),
});

/** `color.toggleNone`'s params as a form. */
export const COLOR_TOGGLE_NONE_PARAMS: PrefGroup = pref.group('Toggle none', {
  slot: pref.enum('Paint', 'focused', [
    { value: 'focused', label: 'Focused' }, { value: 'fill', label: 'Fill' }, { value: 'stroke', label: 'Stroke' },
  ], { description: 'Which paint it toggles between none and the paint it had.' }),
});

/** `color.focus`'s params as a form. */
export const COLOR_FOCUS_PARAMS: PrefGroup = pref.group('Focus paint', {
  slot: pref.enum('Paint', 'fill', ['fill', 'stroke'], { description: 'Which paint a color pick edits.' }),
});

const REQUIRES = ['activePaints', 'paintSelection'] as const;
const slotLabel = (slot: PaintSlot): string => (slot === 'fill' ? 'Set fill' : 'Set stroke');
const isSlot = (v: unknown): v is PaintSlot => v === 'fill' || v === 'stroke';
const paintParam = (params: Readonly<Record<string, unknown>> | undefined, key: string): ActivePaint | undefined =>
  params && Object.hasOwn(params, key) ? (params[key] as ActivePaint) : undefined;

/** Resets the fill and stroke (D). */
export const colorResetAction: Action = {
  id: 'color.reset',
  label: 'Reset colors',
  defaultBinding: [{ spec: { kind: 'key', key: 'd', phase: BETWEEN_GESTURES }, opts: { id: 'color.reset.key' } }],
  requires: REQUIRES,
  params: COLOR_RESET_PARAMS,
  invoker: {
    timing: 'immediate',
    run: (deps: ActionDeps, params) => {
      const { activePaints, paintSelection } = deps;
      if (!activePaints) return;
      const to: ColorResetParams = {};
      const fill = paintParam(params, 'fill');
      const stroke = paintParam(params, 'stroke');
      if (fill !== undefined) to.fill = fill;
      if (stroke !== undefined) to.stroke = stroke;
      const set = activePaints.reset(to);
      paintSelection?.(set, 'Reset colors');
    },
  },
};

/** Exchanges the fill and stroke (X). */
export const colorSwapAction: Action = {
  id: 'color.swap',
  label: 'Swap fill and stroke',
  defaultBinding: [{ spec: { kind: 'key', key: 'x', phase: BETWEEN_GESTURES }, opts: { id: 'color.swap.key' } }],
  requires: REQUIRES,
  invoker: {
    timing: 'immediate',
    run: (deps: ActionDeps) => {
      const { activePaints, paintSelection } = deps;
      if (!activePaints) return;
      const set = activePaints.swap();
      paintSelection?.(set, 'Swap fill and stroke');
    },
  },
};

/** Moves focus to the other paint (Shift+X). Paints nothing. */
export const colorSwapFocusAction: Action = {
  id: 'color.swapFocus',
  label: 'Swap focused paint',
  defaultBinding: [
    { spec: { kind: 'key', key: 'x', mods: { shift: true }, phase: BETWEEN_GESTURES }, opts: { id: 'color.swapFocus.key' } },
  ],
  requires: ['activePaints'],
  invoker: {
    timing: 'immediate',
    run: (deps: ActionDeps) => deps.activePaints?.swapFocus(),
  },
};

/** Toggles a paint, the focused one by default, between none and the paint it had, or its default (/). */
export const colorToggleNoneAction: Action = {
  id: 'color.toggleNone',
  label: 'Toggle none',
  defaultBinding: [{ spec: { kind: 'key', key: '/', phase: BETWEEN_GESTURES }, opts: { id: 'color.toggleNone.key' } }],
  requires: REQUIRES,
  params: COLOR_TOGGLE_NONE_PARAMS,
  invoker: {
    timing: 'immediate',
    run: (deps: ActionDeps, params) => {
      const { activePaints, paintSelection } = deps;
      if (!activePaints) return;
      const slot = isSlot(params?.slot) ? params.slot : activePaints.get().focused;
      const paint = activePaints.toggleNone(slot);
      paintSelection?.({ [slot]: paint }, slotLabel(slot));
    },
  },
};

/** Gives a paint focus: the one a color pick, the none toggle or an alpha slider edits. No default binding. */
export const colorFocusAction: Action = {
  id: 'color.focus',
  label: 'Focus paint',
  requires: ['activePaints'],
  params: COLOR_FOCUS_PARAMS,
  invoker: {
    timing: 'immediate',
    run: (deps: ActionDeps, params) => deps.activePaints?.setFocus(isSlot(params?.slot) ? params.slot : 'fill'),
  },
};

/** Every color action. */
export const COLOR_ACTIONS: readonly Action[] = [
  colorResetAction, colorSwapAction, colorSwapFocusAction, colorToggleNoneAction, colorFocusAction,
];

/** The color actions and the `activePaints` and `paintSelection` deps they read, as one entry for
 *  `<SceneCanvas ambient>`. `read` returns the live active paints; `paint` paints the selection. */
export function createActivePaintsContribution(read: () => ActivePaints, paint: () => PaintSelection): Contribution {
  return {
    id: 'color',
    eligibility: { always: true },
    actions: [...COLOR_ACTIONS],
    deps: { activePaints: read, paintSelection: paint },
  };
}
