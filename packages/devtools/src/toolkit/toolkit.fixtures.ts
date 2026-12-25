/** A small tool set and its actions, for the toolkit views' stories: a select tool, a pen, a hand held on a key, and two
 *  ambient entries that tie on a key. */
import { hitPredicate, type Action, type Tool } from '@weasel-js/core';
import { buildRouteRegistry } from '@weasel-js/core/routing';
import { reportRouteConflicts, type ToolShortcuts } from '@weasel-js/routing';
import type { ToolSlots } from './useToolReflection';

const isAnchor = hitPredicate((hit: unknown): boolean => (hit as { kind?: string } | undefined)?.kind === 'anchor');

const SELECT: Tool = {
  id: 'select',
  eligibility: { focus: true },
  bindings: [
    { spec: { kind: 'drag', target: 'selected-body' }, actionId: 'move' },
    { spec: { kind: 'drag', target: 'empty' }, actionId: 'marquee' },
    { spec: { kind: 'click', target: 'affordance:rotate-handle' }, actionId: 'rotate' },
  ],
};

const PEN: Tool = {
  id: 'pen',
  eligibility: { focus: true },
  bindings: [
    { spec: { kind: 'drag', target: { kindOf: isAnchor } }, actionId: 'pen.adjust' },
    { spec: { kind: 'click', target: 'affordance:anchor' }, actionId: 'pen.select' },
    { spec: { kind: 'key', key: ['Delete', 'Backspace'] }, actionId: 'pen.delete' },
  ],
};

const VIEWPORT: Tool = {
  id: 'viewport',
  eligibility: { always: true },
  bindings: [
    { spec: { kind: 'drag' }, actionId: 'viewport.dragPan' },
    { spec: { kind: 'drag', button: 'middle' }, actionId: 'viewport.dragPan' },
    { spec: { kind: 'wheel', direction: 'up' }, actionId: 'viewport.zoomIn' },
    { spec: { kind: 'key', key: '0', mods: { mod: true } }, actionId: 'viewport.fit' },
  ],
};

/** A tool held on a key, as space-for-hand is: its untargeted drag outranks the active tool's while it is held. */
const HAND: Tool = {
  id: 'hand',
  eligibility: { focus: true },
  bindings: [{ spec: { kind: 'drag' }, actionId: 'hand.pan' }],
};

const MINIMAP: Tool = {
  id: 'minimap',
  eligibility: { always: true },
  bindings: [{ spec: { kind: 'key', key: '0', mods: { mod: true } }, actionId: 'minimap.toggle' }],
};

const action = (id: string, extra: Partial<Action> = {}): Action => ({
  id, label: id, invoker: { timing: 'immediate', run: () => {} }, ...extra,
}) as Action;

export const TOOLS: readonly Tool[] = [SELECT, PEN, HAND, VIEWPORT, MINIMAP];
export const SLOTS: ToolSlots = { registry: ['hand', 'pen', 'select'], ambient: ['minimap', 'viewport'] };
export const SHORTCUTS: ToolShortcuts = { select: [{ key: 'v' }], pen: [{ key: 'p' }], hand: [{ key: 'h' }] };

export const ACTIONS: readonly Action[] = [
  action('move', { group: 'edit' }),
  action('marquee', { group: 'select' }),
  action('rotate', { group: 'edit' }),
  action('pen.adjust', { group: 'pen' }),
  action('pen.select', { group: 'pen' }),
  action('pen.delete', { group: 'pen', enabled: () => 'nothing-selected' }),
  action('hand.pan', { group: 'view' }),
  action('viewport.dragPan', { group: 'view' }),
  action('viewport.zoomIn', { group: 'view' }),
  action('viewport.fit', { group: 'view' }),
  action('minimap.toggle', { group: 'view' }),
  action('undo', { group: 'history', defaultBinding: { kind: 'key', key: 'z', mods: { mod: true } } }),
  action('nudge', { group: 'edit', defaultBinding: { kind: 'key', key: 'ArrowLeft', mods: { shift: 'optional', alt: false } } }),
];

export const ROUTES = buildRouteRegistry(TOOLS);

export const CONFLICTS = reportRouteConflicts({
  registry: [SELECT, PEN, HAND],
  ambient: [VIEWPORT, MINIMAP],
  actions: ACTIONS,
}, () => {});
