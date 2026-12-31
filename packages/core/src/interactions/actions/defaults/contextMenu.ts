import { ActionDisabledReason, type Action, type ActionDeps, type MenuHit, type MenuOpenRequest } from '@weasel-js/routing';
import { scenePoseFrame } from '../transforms/poseFrame';
import { nodeDescriptors, poseDescriptorOf } from '../depTypes/poseDescriptorDep';
import { visualBoundsViaDescriptor } from '../../../core/geometry/poseDescriptor';
import { unionAabb } from 'core/geometry/unionBounds';
import { screenToWorld } from 'core/viewport/viewTransform';
import { viewToTransform } from 'core/viewport/view';
import { asNodeId } from 'core/scene/types';
import type { Point } from '@weasel-js/geom';
import { pressTarget } from 'canvas/hitTargets/pressTarget';
import type { ImmediateParams } from '@weasel-js/routing';
import { BETWEEN_GESTURES } from '@weasel-js/routing';

/** World center of the selection's bounds, else of the visible canvas. */
export function keyboardAnchor(deps: ActionDeps): Point | null {
  const ids = deps.selection?.get() ?? [];
  if (ids.length && deps.scene) {
    const frame = scenePoseFrame(deps.scene);
    const descriptorOf = nodeDescriptors(deps.scene, poseDescriptorOf(deps.poseDescriptor));
    const box = unionAabb(ids.map((id) => visualBoundsViaDescriptor(frame.world(id), descriptorOf(id))));
    if (box) return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  }
  const view = deps.view?.get();
  const size = deps.view?.hostSize?.();
  if (!view || !size) return null;
  const [x, y] = screenToWorld(size.width / 2, size.height / 2, viewToTransform(view));
  return { x, y };
}

/**
 * The hit a menu is picked for, from the dispatcher's own classifier (the
 * `hitAt` and `kindOfNode` deps). A shape under `at` counts as selected, since
 * opening selects it first, and `select` names it when it is not yet; with no
 * `at`, the current selection. A shape the classifier names no node for stays
 * unselected. The kind is the one every selected shape shares, the same by
 * pointer or keyboard. Without a classifier wired, a pointer hit names no body
 * at all, and without a selection neither does a keyboard one.
 */
export function menuHitFor(deps: ActionDeps, at?: Point): { hit: MenuHit; select?: string } {
  if (at) {
    const hit = deps.hitAt?.(at);
    if (!hit) return { hit: {} };
    if (hit.bodyTarget === 'empty') return { hit: { bodyTarget: 'empty' } };
    if (hit.bodyTarget === 'unselected-body' && hit.id === undefined) {
      return { hit: { bodyTarget: 'unselected-body', bodyKind: hit.bodyKind } };
    }
    const selection = deps.selection?.get();
    const candidate = hit.bodyTarget === 'unselected-body' && hit.id !== undefined ? groupFor(deps, hit.id) : undefined;
    const target = candidate !== undefined && !selection?.includes(asNodeId(candidate)) ? candidate : undefined;
    const ids = target !== undefined ? [target] : selection;
    const bodyKind = (deps.kindOfNode && ids?.length ? sharedKind(deps.kindOfNode, ids) : hit.bodyKind);
    return { hit: { bodyTarget: 'selected-body', bodyKind }, ...(target !== undefined ? { select: target } : {}) };
  }
  if (!deps.selection) return { hit: {} };
  const ids = deps.selection.get();
  return { hit: { bodyTarget: ids.length ? 'selected-body' : 'empty', bodyKind: ids.length && deps.kindOfNode ? sharedKind(deps.kindOfNode, ids) : undefined } };
}

/** The kind every one of `ids` has, or none when they differ: a menu on a selection is for all of it. */
function sharedKind(kindOf: (id: string) => string | undefined, ids: readonly string[]): string | undefined {
  const kind = kindOf(ids[0]!);
  return ids.every((id) => kindOf(id) === kind) ? kind : undefined;
}

/** The node a right-click selects: the press target for `id`, as a left press would pick. */
function groupFor(deps: ActionDeps, id: string): string {
  const scene = deps.scene;
  if (!scene) return id;
  const node = (n: string) => scene.get(asNodeId(n));
  return pressTarget(
    { getParent: (n) => node(n)?.parent ?? null, getNode: node },
    id,
    deps.enteredGroup?.get() ?? null,
  );
}

/**
 * Open the menu for a right-click when `params` carry a numeric `clientX` and a `world` point, or
 * else for the keyboard (Shift+F10 or the ContextMenu key). Reads
 * only `menuHost`, `view` and `worldToClient` on a surface without a scene; `selection`, `scene`,
 * `hitAt` and `kindOfNode` refine the hit and the keyboard anchor where they are supplied.
 */
export function openContextMenu(
  deps: ActionDeps,
  params?: Record<string, unknown>,
  anchorOf: (deps: ActionDeps) => Point | null = keyboardAnchor,
): boolean {
  const host = deps.menuHost;
  if (!host) return false;
  const p: ImmediateParams = params ?? {};
  if (typeof p.clientX === 'number' && p.world) {
    const world = p.world;
    const { hit, select } = menuHitFor(deps, world);
    const before = select && deps.selection ? [...deps.selection.get()] : undefined;
    if (select) deps.selection?.set([asNodeId(select)]);
    const opened = host.open({
      hit,
      client: { x: p.clientX, y: p.clientY as number }, world, source: 'pointer', ...raisedOn(deps),
    });
    if (!opened && before) deps.selection?.set(before.map(asNodeId));
    return opened;
  }
  const world = anchorOf(deps);
  const client = world && deps.worldToClient?.(world.x, world.y);
  if (!world || !client) return false;
  return host.open({ hit: menuHitFor(deps).hit, client, world, source: 'keyboard', ...raisedOn(deps) });
}

/** The surface the menu was raised on, whose window its client point is in: the menu host may draw in another. */
const raisedOn = (deps: ActionDeps): { from?: Element } => (deps.inputSurface ? { from: deps.inputSurface } : {});


/**
 * Opens the context menu: for the pointer on a right-click or an unclaimed
 * long-press, selecting the shape under it first; for the keyboard on
 * Shift+F10 or the ContextMenu key, at the selection or else the middle of the view.
 */
export const contextMenuAction: Action & { requires: string[] } = {
  id: 'menu.context',
  label: 'Show Context Menu',
  defaultBinding: [
    { spec: { kind: 'contextMenu' }, opts: { id: 'menu.context.contextMenu' } },
    { spec: { kind: 'key', key: 'F10', mods: { shift: true }, phase: BETWEEN_GESTURES }, opts: { id: 'menu.context.key' } },
    { spec: { kind: 'key', key: 'ContextMenu', phase: BETWEEN_GESTURES }, opts: { id: 'menu.context.menuKey' } },
  ],
  requires: ['menuHost', 'selection', 'scene', 'poseDescriptor', 'view', 'worldToClient', 'hitAt', 'kindOfNode', 'enteredGroup', 'inputSurface'],
  // Disabled when no menu would open, so the dispatcher leaves the press, click and drag to whatever else is bound.
  enabled: (deps, at) => {
    if (!deps?.menuHost) return ActionDisabledReason.NotApplicable;
    const world = at ?? keyboardAnchor(deps);
    const client = at ? { x: 0, y: 0 } : world && deps.worldToClient?.(world.x, world.y);
    if (!world || !client) return ActionDisabledReason.NotApplicable;
    const { hit, select } = menuHitFor(deps, at);
    const req: MenuOpenRequest = { hit, client, world, source: at ? 'pointer' : 'keyboard' };
    const available = select !== undefined && deps.selection && deps.menuHost.hasDefinition
      ? deps.menuHost.hasDefinition(req)
      : deps.menuHost.has(req);
    return available ? true : ActionDisabledReason.NotApplicable;
  },
  invoker: { timing: 'immediate', run: (deps, params) => (openContextMenu(deps, params) ? undefined : 'pass') },
};
