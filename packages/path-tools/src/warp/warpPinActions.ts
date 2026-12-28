/** The pin warp's click actions: add a pin where the click lands, and take one out. */
import { type Action, type ActionDeps, ActionDisabledReason, defineAction, type ImmediateInvoker, type ImmediateParams } from '@weasel-js/routing';
import { transformPoint, invert, pathContainsPoint, pathDistanceToPoint, type Point } from '@weasel-js/geom';
import { unwarpPoint } from '@weasel-js/geom/warp';
import { pathWarpMap } from '@weasel-js/geom/warp/pins';
import { pathOperationTags, type AnyScene } from '@weasel-js/core';
import { BEGINS, REQUIRES, beginOnText, commitTargets, warpHandleScratchOf } from './warpActions';
import { splitByWarp, storeWarp, WARP_LABELS, warpTargets, type WarpTarget } from './warpTargets';
import { selectedWarpLeaves, textsBox } from './warpSelection';
import { outlineSession } from '../shared/outlineSession';

/** A click's world point: where the press landed. */
function clickPoint(p: Readonly<Pick<ImmediateParams, 'press' | 'world'>> | undefined): Point | null {
  return p?.press ?? p?.world ?? null;
}

/** The pin warp a click at `at` adds its pin to: the held warp's id, or `fresh` for the one the selected paths with
 *  no pin warp and the selected text would share. It is the warp of the topmost selected leaf the click lands in,
 *  else of the one whose outline is nearest. Null with nothing selected. */
function pinGroupAt(deps: ActionDeps, at: Point): { warpId: string } | { fresh: true } | null {
  const scene = deps.scene as AnyScene | undefined;
  if (!scene) return null;
  const leaves = selectedWarpLeaves(deps);
  const { held, bare } = splitByWarp(leaves.paths, 'pin');
  type Candidate = { id: string; group: { warpId: string } | { fresh: true }; inside: boolean; gap: number };
  const fresh = { fresh: true } as const;
  const ofPath = (id: string, path: Parameters<typeof pathContainsPoint>[0], group: Candidate['group']): Candidate => ({
    id, group, inside: pathContainsPoint(path, at.x, at.y), gap: pathDistanceToPoint(path, at.x, at.y),
  });
  const candidates: Candidate[] = [
    ...held.map((t) => ofPath(t.node.id, t.node.path, { warpId: t.held.id })),
    ...bare.map((n) => ofPath(n.id, n.path, fresh)),
    ...leaves.texts.flatMap((id): Candidate[] => {
      const b = textsBox(scene, [id]);
      if (!b) return [];
      const dx = Math.max(b.x - at.x, 0, at.x - (b.x + b.width));
      const dy = Math.max(b.y - at.y, 0, at.y - (b.y + b.height));
      return [{ id, group: fresh, inside: dx === 0 && dy === 0, gap: Math.hypot(dx, dy) }];
    }),
  ];
  if (candidates.length === 0) return null;
  const order = new Map(scene.renderOrderNodes().map((n, i) => [String(n.id), i]));
  const top = candidates.filter((c) => c.inside).sort((a, b) => (order.get(b.id) ?? -1) - (order.get(a.id) ?? -1))[0];
  return (top ?? candidates.reduce((a, b) => (b.gap < a.gap ? b : a))).group;
}

/**
 * Place a pin where the click landed, on one pin warp: that of the topmost
 * selected path or text the click lands in, else of the one nearest it, and
 * on every selected path sharing that warp. Selected paths holding no pin
 * warp, and selected text, share one fresh warp, so a click on any of them
 * gives them all one; text converts only when that is the warp clicked. The
 * pin goes where the shape is now: its unwarped point is found by inverting
 * the warp, so the shape keeps its place until the pin is dragged.
 */
export function createAddPinAction(): Action {
  return defineAction<'pin.addPin'>({
    id: 'pin.addPin',
    label: `${WARP_LABELS.pin} — add pin`,
    tags: pathOperationTags('brush'),
    requires: [...BEGINS, 'actionParams'],
    invoker: {
      timing: 'immediate',
      run: (deps, params) => {
        const at = clickPoint(params);
        const group = at && pinGroupAt(deps, at);
        if (!at || !group) return;
        const fresh = 'fresh' in group;
        const { session, box } = fresh
          ? beginOnText(deps, 'pin', 'Add Pin')
          : { session: outlineSession(deps, [], 'Add Pin'), box: undefined };
        // A click cannot wait for a face to load, and a pin laid over the text's box would miss it.
        if (session.drop()) {
          session.cancel();
          return;
        }
        // Every pin warp begins here, so it is made with the settings `pin.drag` is tuned to, as plane and cloth warps are.
        const settings = deps.actionParams?.('pin.drag', params ?? {}) ?? params ?? {};
        const next = new Map<string, { target: WarpTarget; shape: { pose: unknown; data: unknown } }>();
        for (const target of warpTargets(deps, 'pin', settings, box)) {
          if (fresh ? !target.fresh : target.held.id !== group.warpId) continue;
          const { warp } = target.held;
          const back = invert(target.toWorld);
          if (warp.kind !== 'pin' || !back) continue;
          const [lx, ly] = transformPoint(back, at.x, at.y);
          const to = { x: lx, y: ly };
          const from = unwarpPoint(pathWarpMap(warp, target.held.source), to);
          const held = { ...target.held, warp: { ...warp, pins: [...warp.pins, { from, to }] } };
          const shape = storeWarp(target.node, held, target.toWorld);
          if (shape) next.set(target.node.id, { target, shape });
        }
        if (next.size === 0) session.cancel();
        else session.commit(() => commitTargets(deps, next, 'Add Pin'), 'Add Pin');
      },
    },
    enabled: (deps) => {
      const { paths, texts } = selectedWarpLeaves(deps);
      return paths.length > 0 || texts.length > 0 ? true : ActionDisabledReason.SelectionRequired;
    },
  });
}

/** Take out the pin the click landed on, from every path sharing its warp. */
export function createRemovePinAction(): Action {
  return {
    id: 'pin.removePin',
    label: `${WARP_LABELS.pin} — remove pin`,
    tags: pathOperationTags('brush'),
    requires: REQUIRES,
    invoker: {
      timing: 'immediate',
      run: (deps, params) => {
        const scratch = warpHandleScratchOf(params?.affordance);
        if (!scratch || scratch.warpId === null) return;
        const next = new Map<string, { target: WarpTarget; shape: { pose: unknown; data: unknown } }>();
        for (const target of warpTargets(deps, 'pin', {})) {
          const { warp } = target.held;
          if (target.held.id !== scratch.warpId || warp.kind !== 'pin') continue;
          const held = { ...target.held, warp: { ...warp, pins: warp.pins.filter((_, i) => i !== scratch.index) } };
          const shape = storeWarp(target.node, held, target.toWorld);
          if (shape) next.set(target.node.id, { target, shape });
        }
        commitTargets(deps, next, 'Remove Pin');
      },
    } satisfies ImmediateInvoker,
  };
}
