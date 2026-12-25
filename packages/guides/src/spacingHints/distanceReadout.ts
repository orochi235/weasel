import { ANY_MODS, defineAction, drawnBoxes, dynamicActionId, sceneMagnification, scenePoseFrame, unionAabb, type Action, type ActionDeps, type Bounds, type GestureBinding, type ModSpec, type NodeId, type SnapMark, type SnapOutcomeStore, type SnapOutcomeWriter, type SurfaceContribution } from '@weasel-js/core';
import { measureDistances, type DistanceReadout } from './distance';
import type { ImmediateParams, AnyScene } from '@weasel-js/core';
import type { TargetFilter } from '../sources/targets';


/** Options for `createDistanceReadoutContribution`. */
export interface DistanceReadoutOptions {
  /** The key held to show the readout. Default `'alt'`. */
  modifier?: 'alt' | 'ctrl' | 'meta' | 'shift';
  /** The color of the marks it writes. Default: the readout layer's. */
  color?: string;
  /** Contribution id, and the prefix of its action's. Default `'distanceReadout'`. */
  id?: string;
  /** Which nodes it measures to: over one this refuses, it shows nothing. Default every node. */
  filter?: TargetFilter;
}

/** The readout as snap marks: a `distance` per gap, its value divided by the
 *  magnification its ends are drawn at, and a `line` per leader. */
function marksOf(r: DistanceReadout, color: string | undefined, magnification: number): SnapMark[] {
  const c = color === undefined ? {} : { color };
  return [
    ...r.gaps.map((g): SnapMark => {
      const value = (g.max - g.min) / magnification;
      return g.axis === 'x'
        ? { kind: 'distance', from: { x: g.min, y: g.at }, to: { x: g.max, y: g.at }, value, ...c }
        : { kind: 'distance', from: { x: g.at, y: g.min }, to: { x: g.at, y: g.max }, value, ...c };
    }),
    ...r.leaders.flatMap((l): SnapMark[] => {
      if (l.span === undefined) return [];
      return [l.axis === 'x'
        ? { kind: 'line', from: { x: l.offset, y: l.span.min }, to: { x: l.offset, y: l.span.max }, ...c }
        : { kind: 'line', from: { x: l.span.min, y: l.offset }, to: { x: l.span.max, y: l.offset }, ...c }];
    }),
  ];
}

/** What `createDistanceReadoutContribution` returns: a surface contribution, plus a read of
 *  what it is showing. */
export interface DistanceReadoutContribution extends SurfaceContribution {
  /** The distances on screen now; empty while hidden. */
  read(): DistanceReadout;
}

/** The readout action's params: where the hover is, and `show` while the modifier is held. */
export type DistanceReadoutParams = Pick<ImmediateParams, 'world'> & { show?: boolean };

const EMPTY: DistanceReadout = { gaps: [], leaders: [] };
const MODIFIERS: readonly NonNullable<DistanceReadoutOptions['modifier']>[] = ['alt', 'ctrl', 'meta', 'shift'];

/** The ids and every node under them: what the pick under the pointer skips. */
function subtreeOf(scene: AnyScene, ids: readonly NodeId[]): Set<NodeId> {
  const out = new Set<NodeId>();
  const stack = [...ids];
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (out.has(id)) continue;
    out.add(id);
    stack.push(...scene.childrenOf(id));
  }
  return out;
}

/** `ids`' world boxes as the canvas draws them, through its `drawnBoxes` dep
 *  (stroke included unless `boundsIncludeStroke` is off), as its snap
 *  sources measure them; ids the scene no longer holds are skipped. */
function drawnBoundsOf(deps: ActionDeps, scene: AnyScene, ids: readonly NodeId[]): Bounds[] {
  const frame = scenePoseFrame(scene);
  const boxes = drawnBoxes({ ...deps, scene }, frame);
  return ids.filter((id) => scene.get(id) !== undefined).map((id) => boxes.aabb(id, frame.world(id)));
}

/**
 * Distance readouts on hover: while `modifier` is held over a shape, the
 * distances from the selection's box to that shape's, on each axis where they
 * separate, measured by `measureDistances` and drawn as labeled gaps. Pass it
 * in `<SceneCanvas ambient>`. It runs on `hover` bindings, so it claims no
 * input, and it reads the canvas's `selection`, `scene`, `nodeAtPoint`,
 * `poseDescriptor`, `drawnBoxes`, `boundsIncludeStroke`, `view` and
 * `snapReadout` deps, so it measures the boxes its spacing snap does. A press hides it.
 *
 * One instance serves one canvas: what it shows is that canvas's. Build one
 * per canvas; attaching an instance to a second canvas while the first is
 * mounted throws.
 */
export function createDistanceReadoutContribution(opts: DistanceReadoutOptions = {}): DistanceReadoutContribution {
  const id = opts.id ?? 'distanceReadout';
  const modifier = opts.modifier ?? 'alt';
  let shown: DistanceReadout = EMPTY;
  let store: SnapOutcomeStore | null = null;
  let writer: SnapOutcomeWriter | null = null;
  let attached = false;
  const show = (next: DistanceReadout, magnification = 1): void => {
    if (next === shown || (next.gaps.length === 0 && shown.gaps.length === 0)) return;
    shown = next;
    // Marks of its own, no snap's hold; hiding leaves the store to whatever writer it covered.
    if (next.gaps.length === 0) writer?.end();
    else writer?.write(marksOf(next, opts.color, magnification), false);
  };
  const adoptStore = (next: SnapOutcomeStore): void => {
    if (next === store) return;
    writer?.end();
    store = next;
    writer = next.writer();
    shown = EMPTY;
  };

  const action: Action = defineAction<string, DistanceReadoutParams>({
    id: `${id}.measure`,
    label: 'Measure distance to the shape under the pointer',
    requires: ['selection', 'scene', 'nodeAtPoint', 'poseDescriptor', 'drawnBoxes', 'boundsIncludeStroke', 'view', 'snapReadout'],
    invoker: {
      timing: 'immediate',
      run: (deps, params) => {
        const { selection, scene, nodeAtPoint, snapReadout } = deps;
        if (snapReadout !== undefined) adoptStore(snapReadout.store);
        const ids = selection?.get() ?? [];
        if (params?.show !== true || params.world === undefined
          || scene === undefined || nodeAtPoint === undefined || ids.length === 0) {
          show(EMPTY);
          return;
        }
        const picked = nodeAtPoint(params.world, subtreeOf(scene, ids));
        const hit = picked !== null && opts.filter !== undefined && !opts.filter(scene.get(picked)!) ? null : picked;
        const own = drawnBoundsOf(deps, scene, ids);
        const from = own.length === 0 ? null : unionAabb(own);
        const [to] = hit === null ? [] : drawnBoundsOf(deps, scene, [hit]);
        if (from === null || to === undefined) show(EMPTY);
        else show(measureDistances(from, to), sceneMagnification(scene, [...ids, hit!]));
      },
    },
  });

  const mods = (held: boolean): ModSpec => Object.fromEntries(
    MODIFIERS.map((m) => [m, m === modifier ? held : 'optional']),
  );
  const bindings: GestureBinding[] = [
    { spec: { kind: 'hover', mods: mods(true) }, actionId: dynamicActionId(action.id), opts: { id: `${id}.show`, params: { show: true } } },
    { spec: { kind: 'hover', mods: mods(false) }, actionId: dynamicActionId(action.id), opts: { id: `${id}.hide`, params: { show: false } } },
    // Any keys: leaving with the modifier still held is the usual way out, and must still hide it.
    { spec: { kind: 'hover', motion: 'leave', mods: ANY_MODS }, actionId: dynamicActionId(action.id), opts: { id: `${id}.leave`, params: { show: false } } },
  ];

  return {
    id,
    eligibility: { always: true },
    actions: [action],
    bindings,
    attach: (api) => {
      if (attached) throw new Error(`[guides] distance readout '${id}' is attached to a canvas already; createDistanceReadoutContribution serves one canvas, so build one per canvas`);
      attached = true;
      const el = api.element;
      const hide = (): void => show(EMPTY);
      el?.addEventListener('pointerdown', hide, true);
      return () => {
        el?.removeEventListener('pointerdown', hide, true);
        show(EMPTY);
        store = null;
        attached = false;
      };
    },
    read: () => shown,
  };
}
