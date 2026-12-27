/**
 * The kit's bindings that the dispatch fixtures route input through, declared here because the packages they belong to
 * take seconds to load, on every story and test that shows a record. `kitBindings.test.ts` holds each to the original.
 */
import { ANY_MODS, hitPredicate } from '@weasel-js/gestures';
import {
  ActionDisabledReason, BETWEEN_GESTURES, isAnchorOrControl, isPathEditPart, type Action, type Contribution, type Invoker,
} from '@weasel-js/routing';

type Entry = Contribution<never>;

const RUNS: Invoker = { timing: 'immediate', run: () => {} };
const DRAGS: Invoker = { timing: 'ongoing', start: () => ({ onEnd: () => {} }) };
const SNAP_MODS = { ctrl: 'optional', shift: 'optional' } as const;

export const deselect: Action = {
  id: 'deselect', label: 'Deselect', invoker: RUNS,
  defaultBinding: { kind: 'key', key: 'Escape', phase: BETWEEN_GESTURES },
  requires: ['editAnchors'],
  enabled: (deps) => (deps?.editAnchors?.editingId ? ActionDisabledReason.NotApplicable : true),
};
export const leavePathEdit: Action = {
  id: 'leavePathEdit', label: 'Leave path edit', invoker: RUNS,
  defaultBinding: { kind: 'key', key: 'Escape' },
  eligible: { any: [{ editingAnchors: true }, { mode: 'path-edit' }] },
};
/** Core builds this one inside the canvas, around the default tool it returns to. */
export const resetToDefault: Action = {
  id: 'tool.resetToDefault', label: 'Return to default tool', invoker: RUNS,
  defaultBinding: { kind: 'key', key: 'Escape' },
};

export const areaSelect: Action = { id: 'areaSelect', label: 'Area select', invoker: DRAGS, eligible: { capability: 'node.select' } };
export const move: Action = { id: 'move', label: 'Move', invoker: DRAGS, eligible: { capability: 'selection.transform' } };
export const dragPan: Action = { id: 'viewport.dragPan', label: 'Drag to pan viewport', invoker: DRAGS };
export const connect: Action = { id: 'diagram.connect', label: 'Connect', invoker: DRAGS };
export const editAnchors: Action = {
  id: 'editAnchors', label: 'Edit Anchors', invoker: DRAGS,
  defaultBinding: {
    kind: 'drag', target: { kindOf: isAnchorOrControl },
    mods: { alt: 'optional', ctrl: 'optional', meta: 'optional', shift: 'optional' },
  },
  eligible: { capability: 'anchors.edit' },
};

const isEmptyOffChrome = hitPredicate((hit, body) => hit == null && body === 'empty');
const marquee = {
  spec: { kind: 'drag', target: { kindOf: isEmptyOffChrome }, mods: { shift: 'optional' } }, actionId: 'areaSelect',
} as const;

export const selectTool: Entry = {
  id: 'select', eligibility: { focus: true, capabilities: ['node.select'] }, bindings: [marquee],
};
export const areaSelectEntry: Entry = { id: 'selection.areaSelect', eligibility: { always: true }, bindings: [marquee] };
export const dragPanEntry: Entry = {
  id: 'viewport.dragPanBinding', eligibility: { always: true },
  bindings: [{ spec: { kind: 'drag', mods: ANY_MODS }, actionId: 'viewport.dragPan' }],
};
export const moveEntry: Entry = {
  id: 'selection.move', eligibility: { always: true },
  bindings: [
    {
      spec: {
        kind: 'drag', mods: SNAP_MODS,
        target: { kindOf: hitPredicate((hit, body) => body === 'selected-body' && !isPathEditPart(hit)) },
      },
      actionId: 'move',
    },
    { spec: { kind: 'drag', target: 'unselected-body', mods: SNAP_MODS }, actionId: 'move' },
  ],
};
export const PORT_LAYER = 'diagram-ports';
export const portsEntry: Entry = {
  id: 'weasel-diagram', eligibility: { claimed: [PORT_LAYER] },
  bindings: [{ spec: { kind: 'drag', target: `affordance:layer:${PORT_LAYER}` }, actionId: 'diagram.connect' }],
};
