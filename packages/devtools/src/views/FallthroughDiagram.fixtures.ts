import type { DispatchRecord, RecordCandidate } from '@weasel-js/core/routing';

const NO_MODS = { alt: false, ctrl: false, meta: false, shift: false };

function candidate(c: Partial<RecordCandidate> & Pick<RecordCandidate, 'actionId' | 'routes'>): RecordCandidate {
  return { scope: 'ambient', ownerId: null, namesView: false, specificity: [0, 0, 0, 1], ...c };
}

const escape = candidate({ actionId: 'escape', routes: ['[*:initial] keyDown(Escape)'], specificity: [0, 0, 1, 1] });
const leavePathEdit = candidate({ actionId: 'leavePathEdit', routes: ['[*:*] keyDown(Escape)'], eligible: 'mode: path-edit' });
const resetToDefault = candidate({ actionId: 'tool.resetToDefault', routes: ['[*:*] keyDown(Escape)'] });

/** Escape while a path is being edited: the more specific `escape` declines,
 *  and `leavePathEdit` fires. */
export const escapeInPathEdit: DispatchRecord = {
  kind: 'dispatch',
  ts: 53527310,
  input: { eventKind: 'key', key: 'Escape', modifiers: NO_MODS, viewId: 'main', mode: 'path-edit' },
  matched: [escape, resetToDefault, leavePathEdit],
  dropped: [],
  ranked: [
    { candidate: escape, pass: 'all', placedBy: { step: 'first' }, walk: { kind: 'declined', reason: 'not-applicable' } },
    { candidate: leavePathEdit, pass: 'all', placedBy: { step: 'specificity', part: 'phase' }, walk: { kind: 'fired' } },
    { candidate: resetToDefault, pass: 'all', placedBy: { step: 'context' }, walk: { kind: 'not-asked' } },
  ],
  predicted: false,
  fired: 'leavePathEdit',
  outcome: 'handled',
};

const selectAreaSelect = candidate({
  actionId: 'areaSelect',
  routes: ['[*:*] drag => predicate'],
  scope: 'active',
  ownerId: 'select',
  specificity: [1, 0, 0, 1],
  eligible: 'capability: node.select',
});
const ambientAreaSelect = candidate({
  actionId: 'areaSelect',
  routes: ['[*:*] drag => predicate'],
  ownerId: 'selection.areaSelect',
  specificity: [1, 0, 0, 1],
  eligible: 'capability: node.select',
});
const dragPan = candidate({ actionId: 'viewport.dragPan', routes: ['[*:*] drag'], ownerId: 'viewport.dragPanBinding' });

/** A bare drag on empty canvas with the select tool, on a canvas that also
 *  opted into `createAreaSelectContribution` and `createDragPanContribution`: the tool's
 *  marquee wins, and the contribution's binding of the same action is skipped
 *  as a duplicate. */
export const bareDragSelect: DispatchRecord = {
  kind: 'dispatch',
  ts: 53525020,
  input: { eventKind: 'pointerdown', modifiers: NO_MODS, viewId: null, world: { x: 120, y: 80 }, mode: 'normal' },
  matched: [selectAreaSelect, ambientAreaSelect, dragPan],
  dropped: [],
  ranked: [
    { candidate: selectAreaSelect, pass: 'all', placedBy: { step: 'first' }, walk: { kind: 'fired' } },
    { candidate: ambientAreaSelect, pass: 'all', placedBy: { step: 'tier' }, walk: { kind: 'duplicate' } },
    { candidate: dragPan, pass: 'all', placedBy: { step: 'specificity', part: 'target' }, walk: { kind: 'not-asked' } },
  ],
  predicted: false,
  fired: 'areaSelect',
  outcome: 'handled',
};

const moveBody = candidate({
  actionId: 'move',
  routes: ['[*:*] drag => unselected-body'],
  scope: 'active',
  ownerId: 'select',
  specificity: [1, 0, 0, 1],
});
const portsConnect = candidate({
  actionId: 'ports.connect',
  routes: ['[*:*] drag => affordance:layer:diagram-ports'],
  specificity: [1, 0, 0, 1],
});

/** A press on a diagram port: the port layer's exclusive claim bars every
 *  binding that does not read its affordance. */
export const claimDropped: DispatchRecord = {
  kind: 'dispatch',
  ts: 53524880,
  input: { eventKind: 'pointerdown', modifiers: NO_MODS, viewId: 'main', world: { x: 312, y: 144 }, mode: 'normal' },
  matched: [moveBody, dragPan, portsConnect],
  dropped: [
    { candidate: moveBody, filter: 'claim', owner: 'layer:diagram-ports' },
    { candidate: dragPan, filter: 'claim', owner: 'layer:diagram-ports' },
  ],
  ranked: [{ candidate: portsConnect, pass: 'all', placedBy: { step: 'first' }, walk: { kind: 'fired' } }],
  predicted: false,
  fired: 'ports.connect',
  outcome: 'handled',
};

const moveAnchors = candidate({
  actionId: 'moveAnchors',
  routes: ['[*:*] drag => anchor', '[*:*] drag => anchor +shift'],
  scope: 'active',
  ownerId: 'path-edit',
  specificity: [1, 0, 0, 1],
});
const transformSelection = candidate({
  actionId: 'transformSelection',
  routes: ['[*:*] drag => selection'],
  specificity: [1, 0, 0, 1],
  eligible: 'capability: has-selection',
});

/** What a press at the pointer would do, asked without invoking anything. */
export const predictedHover: DispatchRecord = {
  kind: 'dispatch',
  ts: 53528000,
  input: { eventKind: 'pointerdown', modifiers: NO_MODS, viewId: 'main', world: { x: 48, y: 210 }, mode: 'path-edit' },
  matched: [moveAnchors, transformSelection, dragPan],
  dropped: [{ candidate: transformSelection, filter: 'ineligible', rule: 'capability: has-selection' }],
  ranked: [
    { candidate: moveAnchors, pass: 'all', placedBy: { step: 'first' }, walk: { kind: 'would-fire' } },
    { candidate: dragPan, pass: 'all', placedBy: { step: 'tier' }, walk: { kind: 'not-asked' } },
  ],
  predicted: true,
  fired: 'moveAnchors',
  outcome: 'handled',
};

const snapGuides = candidate({ actionId: 'snap.guides', routes: ['[*] hover'], ownerId: 'snap' });
const hoverHighlight = candidate({ actionId: 'hover.highlight', routes: ['[*] hover'], ownerId: 'select' });

/** A hover heard by two bindings: a hover broadcasts, so both actions run. */
export const broadcastHover: DispatchRecord = {
  kind: 'dispatch',
  ts: 53528500,
  input: { eventKind: 'hover', modifiers: NO_MODS, viewId: 'main', world: { x: 64, y: 96 }, mode: 'normal' },
  matched: [snapGuides, hoverHighlight],
  dropped: [],
  ranked: [
    { candidate: snapGuides, pass: 'all', placedBy: { step: 'first' }, walk: { kind: 'fired' } },
    { candidate: hoverHighlight, pass: 'all', placedBy: { step: 'order' }, walk: { kind: 'fired' } },
  ],
  predicted: false,
  fired: 'snap.guides',
  outcome: 'handled',
};

const loupeInside = candidate({ actionId: 'loupe.zoom', routes: ['[*:*] keyDown(3)'], ownerId: 'loupe' });
const zoomPreset = candidate({ actionId: 'viewport.zoomPreset', routes: ['[*:*] keyDown(3)'] });

/** 3 pressed with a cascading keymap open: the keymap's own binding declines, and the key passes on to a fresh
 *  ranking of the bindings outside it, where the ambient action fires. */
export const cascadingKeymap: DispatchRecord = {
  kind: 'dispatch',
  ts: 53529400,
  input: { eventKind: 'key', key: '3', modifiers: NO_MODS, viewId: 'main', mode: 'normal' },
  matched: [loupeInside, zoomPreset],
  dropped: [],
  ranked: [
    { candidate: loupeInside, pass: 'keymap', placedBy: { step: 'first' }, walk: { kind: 'declined', reason: 'off' } },
    { candidate: zoomPreset, pass: 'outside', placedBy: { step: 'first' }, walk: { kind: 'fired' } },
  ],
  predicted: false,
  fired: 'viewport.zoomPreset',
  outcome: 'handled',
};

/** What a press would do while a drag is in flight: the drag takes it, so no binding is walked. */
export const takenInFlight: DispatchRecord = {
  kind: 'dispatch',
  ts: 53529700,
  input: { eventKind: 'pointerdown', modifiers: NO_MODS, viewId: 'main', world: { x: 200, y: 40 }, mode: 'normal' },
  matched: [moveBody, dragPan],
  dropped: [],
  ranked: [],
  skipped: 'in-flight',
  predicted: true,
  fired: null,
  outcome: 'handled',
};

/** Shift+Space with nothing bound to it. */
export const nothingMatched: DispatchRecord = {
  kind: 'dispatch',
  ts: 53529100,
  input: { eventKind: 'key', key: ' ', modifiers: { ...NO_MODS, shift: true }, viewId: null },
  matched: [],
  dropped: [],
  ranked: [],
  predicted: false,
  fired: null,
  outcome: 'unhandled',
};
