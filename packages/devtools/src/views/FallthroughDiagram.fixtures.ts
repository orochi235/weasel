/** Records of the kit's own bindings, each made by putting its input through a dispatcher, never written by hand. */
import type { DispatchRecord } from '@weasel-js/core/routing';
import type { GestureSpec } from '@weasel-js/gestures';
import { buildToolOffhandBindings, createToolOffhandAction, type Action, type Contribution } from '@weasel-js/routing';
import { dispatched, dragFrom, hoverAt, predicted, pressKey } from './dispatchScenario.fixtures';
import {
  PORT_LAYER, areaSelect, areaSelectEntry, connect, deselect, dragPan, dragPanEntry, editAnchors, leavePathEdit, move, moveEntry,
  portsEntry, resetToDefault, selectTool,
} from './kitBindings.fixtures';

const editingPath = { mode: 'path-edit', editingAnchors: true, viewId: 'main' } as const;

/** Escape while a path is being edited: the more specific `deselect` declines,
 *  and `leavePathEdit` fires. */
export const escapeInPathEdit: DispatchRecord = dispatched(53527310, {
  ...editingPath,
  actions: [deselect, resetToDefault, leavePathEdit],
  deps: { editAnchors: { editingId: 'path' } },
}, pressKey('Escape'));

/** A bare drag on empty canvas with the select tool, on a canvas that also
 *  opted into `createAreaSelectContribution` and `createDragPanContribution`: the tool's
 *  marquee wins, and the contribution's binding of the same action is skipped
 *  as a duplicate. */
export const bareDragSelect: DispatchRecord = dispatched(53525020, {
  actions: [areaSelect, dragPan],
  entries: [selectTool, areaSelectEntry, dragPanEntry],
  activeTool: 'select',
}, dragFrom(120, 80, { bodyTarget: 'empty' }));

/** A press on a diagram port: the port layer's exclusive claim bars every
 *  binding that does not read its affordance. */
export const claimDropped: DispatchRecord = dispatched(53524880, {
  actions: [move, dragPan, connect],
  entries: [moveEntry, dragPanEntry, portsEntry],
  viewId: 'main',
}, dragFrom(312, 144, {
  bodyTarget: 'unselected-body',
  affordance: { kind: `layer:${PORT_LAYER}`, owner: PORT_LAYER, strength: 'exclusive', claimedKinds: ['pointer'] },
}));

/** What a press at the pointer would do, asked without invoking anything: over an anchor of the path being edited,
 *  where the mode allows no move of the body under it. */
export const predictedHover: DispatchRecord = predicted(53528000, {
  ...editingPath,
  actions: [move, dragPan, editAnchors],
  entries: [moveEntry, dragPanEntry],
}, dragFrom(48, 210, { bodyTarget: 'unselected-body', affordance: { kind: 'anchor:2' } }));

const sample = (id: string, binding?: Action['defaultBinding']): Action =>
  ({ id, label: id, invoker: { timing: 'immediate', run: () => {} }, ...(binding && { defaultBinding: binding }) });
const hovering = (id: string, actionId: string): Contribution<never> =>
  ({ id, eligibility: { always: true }, bindings: [{ spec: { kind: 'hover' }, actionId }] });

/** A hover two bindings would hear: a hover broadcasts, so both actions run. The trace logs none, so it is predicted. */
export const broadcastHover: DispatchRecord = predicted(53528500, {
  actions: [sample('snap.guides'), sample('hover.highlight')],
  entries: [hovering('snap', 'snap.guides'), hovering('highlight', 'hover.highlight')],
  viewId: 'main',
}, hoverAt(64, 96));

const digit = (key: string): GestureSpec => ({ kind: 'key', key });
const loupe = (key: string): Contribution<never> => ({
  id: 'loupe', eligibility: { keymap: { unbound: 'cascade' } }, bindings: [{ spec: digit(key), actionId: 'loupe.zoom' }],
});

/** 3 pressed with a cascading keymap open: the keymap's own binding declines, and the key passes on to a fresh
 *  ranking of the bindings outside it, where the ambient action fires. */
export const cascadingKeymap: DispatchRecord = dispatched(53529400, {
  actions: [{ ...sample('loupe.zoom'), enabled: () => 'off' as never }, sample('viewport.zoomPreset', digit('3'))],
  entries: [loupe('3')],
  keymap: 'loupe',
  viewId: 'main',
}, pressKey('3'));

/** 3 again, with the keymap's action running and passing the key on. */
export const passedOn: DispatchRecord = dispatched(53529450, {
  actions: [{ ...sample('loupe.zoom'), invoker: { timing: 'immediate', run: () => 'pass' } }, sample('viewport.zoomPreset', digit('3'))],
  entries: [loupe('3')],
  keymap: 'loupe',
  viewId: 'main',
}, pressKey('3'));

/** Escape with a keymap open that binds only 2: closing the keymap handles it, and no binding is asked. */
export const closedKeymap: DispatchRecord = dispatched(53529500, {
  actions: [sample('loupe.zoom')],
  entries: [loupe('2')],
  keymap: 'loupe',
  viewId: 'main',
}, pressKey('Escape'));

const spaceDown = { kind: 'keyHeld', key: ' ', phase: 'down', altKey: false, ctrlKey: false, metaKey: false, shiftKey: false } as const;

/** What a repeat of the Space already holding the hand tool would do: the hold takes it, so no binding is walked. */
export const takenInFlight: DispatchRecord = predicted(53529700, {
  actions: [createToolOffhandAction(buildToolOffhandBindings([{ toolId: 'hand', key: ' ' }]))],
  deps: { activeTool: { pushHotkey: () => {}, popHotkey: () => {} } },
  viewId: 'main',
}, spaceDown, [spaceDown]);

/** Shift+Space with nothing bound to it. */
export const nothingMatched: DispatchRecord = dispatched(53529100, { actions: [] }, pressKey(' ', { shift: true }));

const emptyPasses = (keymapEligible: boolean, outsideEligible: boolean): DispatchRecord =>
  dispatched(53529410, {
    actions: [
      {
        ...sample('loupe.zoom'),
        ...(keymapEligible ? {} : { eligible: { mode: 'absent-mode' } }),
        invoker: { timing: 'immediate', run: () => 'pass' },
      },
      {
        ...sample('viewport.zoomPreset', digit('3')),
        ...(outsideEligible ? {} : { eligible: { mode: 'absent-mode' } }),
      },
    ],
    entries: [loupe('3')],
    keymap: 'loupe',
  }, pressKey('3'));

export const emptyKeymapPass = emptyPasses(false, true);
export const emptyOutsidePass = emptyPasses(true, false);
export const emptyKeymapAndOutsidePasses = emptyPasses(false, false);
