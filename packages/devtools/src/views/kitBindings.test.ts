/** The dispatch fixtures' stand-ins for the kit's bindings, held to the originals. */
import { expect, it } from 'vitest';
import { createDragPanContribution, viewportDragPanAction } from '@weasel-js/core';
import { PORT_AFFORDANCE_KIND, createDiagramPortsContribution } from '@weasel-js/diagram';
import {
  areaSelectAction, createAreaSelectContribution, createPickerSelectTool, createSelectionMoveContribution, deselectAction, moveAction,
} from '@weasel-js/editing';
import type { GestureSpec } from '@weasel-js/gestures';
import { editAnchorsAction } from '@weasel-js/path-tools';
import { anchorKeys } from '@weasel-js/path-tools/presets';
import { actionBindings, routesForSpec, type Action, type Contribution } from '@weasel-js/routing';
import * as kit from './kitBindings.fixtures';

/** What a record shows of an action. */
const shownOf = (a: Action) => ({ id: a.id, eligible: a.eligible, routes: actionBindings(a).map((b) => routesForSpec(b.spec)) });

/** Each press a drag can start with, for asking what a target predicate takes. */
const PRESSES = [undefined, 'anchor:1', 'controlIn:1', 'segment', 'rotate-handle'].flatMap((hit) =>
  (['empty', 'selected-body', 'unselected-body'] as const).map((body) => [hit && { kind: hit }, body] as const));
const takes = (spec: GestureSpec) => {
  const target = 'target' in spec ? spec.target : undefined;
  return typeof target === 'object' ? PRESSES.map((press) => target.kindOf(...press)) : target;
};
const boundBy = (entry: Contribution<never>, actionId: string) => (entry.bindings ?? [])
  .filter((b) => b.actionId === actionId && b.spec.kind === 'drag')
  .map((b) => [routesForSpec(b.spec), takes(b.spec)]);

const leave = anchorKeys.actions!.find((a) => a.id === 'leavePathEdit')!;
const ports = createDiagramPortsContribution({ participants: () => [] });

it.each<[Action, Action]>([
  [kit.deselect, deselectAction], [kit.leavePathEdit, leave], [kit.areaSelect, { ...areaSelectAction, defaultBinding: undefined }],
  [kit.move, { ...moveAction, defaultBinding: undefined }], [kit.dragPan, viewportDragPanAction],
  [kit.connect, { ...ports.actions![0]!, defaultBinding: undefined }], [kit.editAnchors, editAnchorsAction],
])('declares $id as the kit does', (mine, theirs) => {
  expect(shownOf(mine)).toEqual(shownOf(theirs));
});

const select = createPickerSelectTool(() => ({}) as never, () => ({ pickEvery: () => [] }));
it.each<[Contribution<never>, unknown, string]>([
  [kit.selectTool, select, 'areaSelect'], [kit.areaSelectEntry, createAreaSelectContribution(), 'areaSelect'],
  [kit.dragPanEntry, createDragPanContribution(), 'viewport.dragPan'], [kit.moveEntry, createSelectionMoveContribution(), 'move'],
  [kit.portsEntry, ports, 'diagram.connect'],
])('binds the drag of $id as the kit does', (mine, given, actionId) => {
  const theirs = given as Contribution<never>;
  expect([mine.id, mine.eligibility]).toEqual([theirs.id, theirs.eligibility]);
  expect(boundBy(mine, actionId)).not.toEqual([]);
  expect(boundBy(mine, actionId)).toEqual(boundBy(theirs, actionId));
});

it('names the port layer as the kit does', () => {
  expect(`layer:${kit.PORT_LAYER}`).toBe(PORT_AFFORDANCE_KIND);
});
