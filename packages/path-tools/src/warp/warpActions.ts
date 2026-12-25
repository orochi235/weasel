/**
 * The warp actions. A warp tool binds the per-kind ones (`<kind>.drag`,
 * `pin.addPin`, `pin.removePin`) and owns them; `expandWarp` and
 * `configureWarp` work on whatever warp the selection holds and ship with
 * `pathTools.warp`.
 */
import {
  type Action, type ActionDeps, ActionDisabledReason, defineAction, type ImmediateInvoker, type ImmediateParams, type InvocationCtx,
  type OngoingHandle, resolveParams,
} from '@weasel-js/routing';
import { createEmitter } from '@weasel-js/registry';
import { transformPoint, invert, pathContainsPoint, pathDistanceToPoint, type Point } from '@weasel-js/geom';
import { moveWarpControl, pathWarpMap, unwarpPoint, warpControls } from '@weasel-js/geom/warp';
import {
  commitOps, type Op, quantizedShape, reshapeTo, pathOperationTags, type AnyScene,
} from '@weasel-js/core';
import { heldPathWarpOf, resolvePathWarp, withoutPathWarp } from './pathWarp';
import {
  freshWarp, freshWarpBox, splitByWarp, storeWarp, WARP_LABELS, warpTargets, withWarpSettings, type WarpKind, type WarpSettings,
  type WarpTarget,
} from './warpTargets';
import { selectedWarpLeaves, selectedWarpPaths, textsBox } from './warpSelection';
import { outlineSession, type OutlineSession } from '../shared/outlineSession';
import { icon } from '../icons.gen';
import { warpSettingsForm } from './warpSettingsForm';
import { configureWarpParams, settingsOfWarp, warpDragParams } from './warpParams';
import type {} from '../actionParamSchema';
import * as groups from '@weasel-js/core/groups';
import * as coreOps from '@weasel-js/core/ops';

/** What a press on a warp control hands the drag that follows. */
export interface WarpHandleScratch {
  /** The warp the control belongs to, or null for one shown over a selection
   *  holding none yet, which the drag makes. */
  warpId: string | null;
  /** The control's index, as `warpControls` counts them. */
  index: number;
}

/** Nodes as an in-flight warp drag would leave them, for the chrome drawing
 *  the warp's controls to follow the drag rather than the scene. */
export interface WarpLive {
  get(id: string): { pose: unknown; data: unknown } | undefined;
  set(next: ReadonlyMap<string, { pose: unknown; data: unknown }> | null): void;
  subscribe(listener: () => void): () => void;
}

/** An empty {@link WarpLive}. */
export function createWarpLive(): WarpLive {
  let current: ReadonlyMap<string, { pose: unknown; data: unknown }> | null = null;
  const changed = createEmitter();
  return {
    get: (id) => current?.get(id),
    set: (next) => { current = next; changed.emit(); },
    subscribe: changed.subscribe,
  };
}

/** The scratch a control press carried, or null when the press was elsewhere. */
export function warpHandleScratchOf(hit: unknown): WarpHandleScratch | null {
  const payload = (hit as { payload?: unknown } | null | undefined)?.payload as Partial<WarpHandleScratch> | undefined;
  return payload && typeof payload.index === 'number' && payload.warpId !== undefined
    ? payload as WarpHandleScratch
    : null;
}

const REQUIRES: ('operands' | 'scene' | 'applyOps')[] = ['operands', 'scene', 'applyOps'];
/** What an action that begins a warp reads besides: text it converts first goes through these. */
const BEGINS = [...REQUIRES, 'history', 'createOutlinesAdapter', 'notices'] as const;

/**
 * Convert the selected text to outlines for a warp beginning on it, in a
 * journal under `label`, and answer the box a fresh warp goes over: the one its
 * controls were shown on, around the text as it was.
 */
function beginOnText(deps: ActionDeps, kind: WarpKind, label: string): { session: OutlineSession; box: ReturnType<typeof freshWarpBox> } {
  const leaves = selectedWarpLeaves(deps);
  const scene = deps.scene as AnyScene | undefined;
  const box = scene ? freshWarpBox(scene, leaves, kind) : null;
  const session = outlineSession(deps, leaves.texts, label);
  session.convert();
  return { session, box };
}

function commitTargets(deps: ActionDeps, next: ReadonlyMap<string, { target: WarpTarget; shape: { pose: unknown; data: unknown } }>, label: string): void {
  const ops: Op[] = [];
  for (const { target, shape } of next.values()) ops.push(...reshapeTo(target.node.node, shape, label));
  commitOps(deps, ops, label);
}

type Shapes = Map<string, { target: WarpTarget; shape: { pose: unknown; data: unknown } }>;

/** What a press on control `scratch` of the selection's `kind` warp takes hold of: text converted for a fresh
 *  warp, the targets sharing the warp, and the control's place in world space. Null where there is none. */
function grabControl(deps: ActionDeps, kind: WarpKind, label: string, scratch: WarpHandleScratch, settings: WarpSettings) {
  // Only a fresh warp's controls stand over text: a held warp is on paths already.
  const fresh = scratch.warpId === null;
  const { session, box } = fresh
    ? beginOnText(deps, kind, label)
    : { session: outlineSession(deps, [], label), box: undefined };
  const targetsNow = () => warpTargets(deps, kind, settings, box)
    .filter((t) => (fresh ? t.fresh : t.held.id === scratch.warpId));
  const targets = targetsNow();
  const first = targets[0];
  // Text whose face is still loading converts on a later move; the fresh warp it joins is laid over `box` already.
  const warp = first?.held.warp ?? (fresh && box && session.waiting() ? freshWarp(kind, box, settings) : null);
  const control = warp && warpControls(warp)[scratch.index];
  if (!control) {
    session.cancel();
    return null;
  }
  const [x, y] = first ? transformPoint(first.toWorld, control.x, control.y) : [control.x, control.y];
  /** The targets again once text still waiting has converted, or null while none has. */
  const retarget = (): WarpTarget[] | null => (session.waiting() && session.convert().length > 0 ? targetsNow() : null);
  return { session, targets, control: { x, y }, retarget, targetsNow };
}

/** Each target with its warp's control `index` moved to `world`, then remade under `tuned` when given, as `scene`'s
 *  quantize rule stores it. */
function shapesWith(
  scene: QuantizedScene, targets: readonly WarpTarget[], index: number, world: Point, tuned?: WarpSettings,
): Shapes {
  const out: Shapes = new Map();
  for (const target of targets) {
    const back = invert(target.toWorld);
    if (!back) continue;
    const [lx, ly] = transformPoint(back, world.x, world.y);
    const moved = { ...target.held, warp: moveWarpControl(target.held.warp, index, { x: lx, y: ly }) };
    const shape = storeWarp(target.node, tuned ? withWarpSettings(moved, tuned) : moved, target.toWorld);
    if (shape) out.set(target.node.id, { target, shape: scene ? quantizedShape(scene, shape) : shape });
  }
  return out;
}

type QuantizedScene = Parameters<typeof quantizedShape>[0] | undefined;

/**
 * Drag one control of the selection's `kind` warp: a plane warp's corner, a
 * cloth warp's mesh point, a pin warp's pin. Every selected path sharing that warp
 * follows the control. A press on the controls shown over a selection with no
 * warp of this kind yet makes one, from the binding's params
 * ({@link WarpSettings}), and the drag is its first edit. One undo step, which
 * the last-operation panel replays with the warp remade under other settings
 * (`warpDragParams`): the control moved as it was, then the warp remade, so a
 * cloth warp's new grid is resampled from the mesh the drag bent.
 */
export function createWarpDragAction(kind: WarpKind, live?: WarpLive): Action {
  const label = WARP_LABELS[kind];
  return defineAction<`${WarpKind}.drag`, WarpSettings>({
    id: `${kind}.drag`,
    label: `${label} — drag control`,
    tags: pathOperationTags(kind === 'pin' ? 'brush' : 'box'),
    requires: [...BEGINS],
    params: warpDragParams(kind),
    invoker: {
      timing: 'ongoing',
      start(ctx, opts): OngoingHandle<WarpSettings> {
        const scratch = warpHandleScratchOf(ctx.drag?.affordance);
        if (!scratch) return {};
        const deps = ctx.deps;
        const settings = resolveParams(opts?.params) ?? {};
        const grabbed = grabControl(deps, kind, label, scratch, settings);
        if (!grabbed) return {};
        const { session, control, retarget, targetsNow } = grabbed;
        let { targets } = grabbed;
        const press = ctx.drag?.start ?? ctx.world;
        let current: Shapes = new Map();
        const publish = () => live?.set(new Map([...current].map(([id, e]) => [id, e.shape])));
        // Where the control was last put: a move that leaves it there keeps the previews it made, unless text that
        // was waiting has converted since. The release sets it too, so `replay` starts from where the drag ended.
        let last: Point | null = null;
        const placed = (c: InvocationCtx): Point => {
          const at = c.drag?.current ?? c.world;
          return { x: control.x + at.x - press.x, y: control.y + at.y - press.y };
        };
        return {
          kind: `${kind}.drag`,
          onMove(m): void {
            const world = placed(m);
            if (last !== null && last.x === world.x && last.y === world.y) {
              const converted = retarget();
              if (!converted) return;
              targets = converted;
            } else {
              last = world;
              targets = retarget() ?? targets;
            }
            current = shapesWith(deps.scene as QuantizedScene, targets, scratch.index, world);
            publish();
          },
          onEnd(end, reason): void {
            current = new Map();
            live?.set(null);
            const world = placed(end);
            // A release at the press with no move in between edits nothing, and leaves text as it was.
            const unmoved = last === null && world.x === control.x && world.y === control.y;
            if (reason === 'cancel' || unmoved) {
              session.cancel();
              return;
            }
            last = world;
            // What the release commits is built from the scene as it is now, with text that was waiting given one
            // more try: a target edited, removed or locked mid-drag answers as it now stands.
            if (session.waiting()) session.convert();
            targets = targetsNow();
            const done = shapesWith(deps.scene as QuantizedScene, targets, scratch.index, world);
            if (done.size === 0) session.cancel();
            else session.commit(() => commitTargets(deps, done, label), label);
          },
          params: () => (targets[0] ? settingsOfWarp(targets[0].held) : settings),
          replay(params): void {
            const to = last;
            const again = to && grabControl(deps, kind, label, scratch, settings);
            if (!to || !again) return;
            const done = shapesWith(deps.scene as QuantizedScene, again.targets, scratch.index, to, params);
            if (done.size === 0) again.session.cancel();
            else again.session.commit(() => commitTargets(deps, done, label), label);
          },
          previewIds: () => (current.size > 0 ? [...current.keys()] : null),
          previewPose: (id: string) => current.get(id)?.shape.pose ?? null,
          previewData: (id: string) => current.get(id)?.shape.data ?? null,
        };
      },
    },
  });
}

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

/** Absorbs a press on a warp control, so the drag it grows into is the
 *  control's: an exclusive claim with nothing bound to the press drops it. */
export function createWarpGrabAction(kind: WarpKind): Action {
  return {
    id: `${kind}.grab`,
    label: `${WARP_LABELS[kind]} — grab control`,
    invoker: { timing: 'immediate', run: () => {} },
  };
}

/** Whether a selected path holds a warp, even one an edit since has left stale: what Expand Warp drops. */
function holdsWarp(deps?: ActionDeps): true | ActionDisabledReason {
  return selectedWarpPaths(deps).some(({ node }) => heldPathWarpOf(node.data))
    ? true
    : ActionDisabledReason.NotApplicable;
}

/** Whether a selected path holds a warp that still makes its shape: what Warp Settings remakes. */
function holdsLiveWarp(deps?: ActionDeps): true | ActionDisabledReason {
  return selectedWarpPaths(deps).some(({ shown }) => resolvePathWarp(shown))
    ? true
    : ActionDisabledReason.NotApplicable;
}

/**
 * Drop the warp from each selected path, keeping the geometry it made: the
 * shape becomes plain geometry that path editing and other warps start from.
 */
export const expandWarpAction: Action = {
  id: 'expandWarp',
  label: 'Expand Warp',
  icon: icon('expand'),
  tags: pathOperationTags('command'),
  group: groups.path,
  requires: REQUIRES,
  invoker: {
    timing: 'immediate',
    run: (deps) => {
      const ops: Op[] = [];
      for (const { node } of selectedWarpPaths(deps)) {
        if (!heldPathWarpOf(node.data)) continue;
        ops.push(coreOps.setData({ id: node.id, from: node.data, to: withoutPathWarp(node.data), label: 'Expand Warp' }));
      }
      commitOps(deps, ops, 'Expand Warp');
    },
  } satisfies ImmediateInvoker,
  enabled: holdsWarp,
};

/**
 * Remake the selection's warps under new settings (`params`, a
 * {@link WarpSettings}, plus an optional `kind` limiting it to one kind of
 * warp): switch a plane warp between free and perspective, a cloth warp between
 * its mappings or to a finer grid, or refit at another tolerance. One undo
 * step. Its settings form shows what the selection holds, and the
 * last-operation panel the settings a run changed (`configureWarpParams`).
 */
export const configureWarpAction = defineAction({
  id: 'configureWarp',
  label: 'Warp Settings',
  icon: icon('core:tune'),
  tags: pathOperationTags('command'),
  group: groups.path,
  requires: REQUIRES,
  settings: warpSettingsForm,
  params: configureWarpParams,
  enabled: holdsLiveWarp,
  invoker: {
    timing: 'immediate',
    run: (deps, params) => {
      const settings = params ?? {};
      const next = new Map<string, { target: WarpTarget; shape: { pose: unknown; data: unknown } }>();
      for (const node of selectedWarpPaths(deps)) {
        const resolved = resolvePathWarp(node.shown);
        if (!resolved || (settings.kind && resolved.held.warp.kind !== settings.kind)) continue;
        const held = withWarpSettings(resolved.held, settings);
        if (held === resolved.held) continue;
        const shape = storeWarp(node, held, resolved.toWorld);
        if (shape) next.set(node.id, { target: { node, ...resolved, fresh: false }, shape });
      }
      commitTargets(deps, next, 'Warp Settings');
    },
  },
});
