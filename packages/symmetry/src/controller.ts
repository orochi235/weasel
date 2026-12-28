import { createEmitter, deepEqual } from '@weasel-js/registry';
import { ANY_MODS, composesFrames, frameInverts, heldInFrame, hitPredicate, inPlane, scenePoseAdapter, insertLayerOf, type Action, type NodeId, type Scene, type SurfaceContribution } from '@weasel-js/core';
import { bakeSymmetry, type BakeResult } from './bake';
import {
  centerUnder, editSymmetries, isSymmetryGroup, centerOfPose, symmetryOf, symmetrySpecOf, symmetryGroupOf,
  symmetryGroupSpec, type SymmetryReading,
} from './group';
import { keepContentsPut, reachFrom } from './frames';
import { createSymmetryHandleAction, SYMMETRY_HANDLE_ACTION_ID } from './handleDrag';
import { SYMMETRY_GUIDE_ID, SYMMETRY_HANDLE_KIND, createSymmetryGuideLayer, hasAxis, type SymmetryGuideStyle, type SymmetryHandlePress } from './guide';
import type { SymmetrySpec } from './kinds';
import type { Point } from '@weasel-js/geom';

/** What changes on a group: its spec, its center, or both. */
export interface SymmetryChange {
  spec?: Partial<SymmetrySpec>;
  /** The center in the group’s layer world, left as it is if its parent frame is singular or its contents cannot be kept in place. */
  center?: Point;
}

/** Live symmetry on one scene: which group is active, whether new shapes go
 *  into it, the edits a group takes, and the canvas entry that wires it all up. */
export interface SymmetryController {
  readonly scene: Scene<unknown, string, unknown>;
  /** The group whose guide and handles show, and that new shapes are drawn
   *  into while {@link drawsInto} holds, or null for none. Answers null once
   *  that group is gone, an undone create say. */
  active(): NodeId | null;
  setActive(id: NodeId | null): void;
  /** Whether new shapes go into the active group. On by default. Off, a shape
   *  goes where the canvas would put it with no symmetry, and the active
   *  group's guide and handles still show. */
  drawsInto(): boolean;
  setDrawsInto(on: boolean): void;
  /** Hear that the active group, or anything about it, changed, an Undo, a Redo or another edit included. */
  subscribe(listener: () => void): () => void;
  /** Add an empty group, one undo step, and make it the active one. Its layer
   *  defaults to the parent’s layer or the top-level insertion layer (`insertLayerOf`). `center` is in the world, as every
   *  center the controller reads and takes is, wherever `parent` puts it.
   *  Under a singular frame, where every stored center draws flat, it stores
   *  `center` as given. */
  create(opts: { center: Point; symmetry?: Partial<SymmetrySpec>; layer?: string; parent?: NodeId | null }): NodeId;
  /** Group `id`'s spec, center and frame, or null when it is not a symmetry group. */
  read(id: NodeId | null): SymmetryReading | null;
  /** Change a group, one undo step. */
  update(id: NodeId, change: SymmetryChange, label?: string): void;
  /** Change a group with no undo step, for the frames of a drag. */
  preview(id: NodeId, change: SymmetryChange): void;
  /** Replace a group with a plain one holding real copies. See {@link bakeSymmetry}. */
  bake(id: NodeId): BakeResult | null;
  /**
   * The canvas entry, for `<SceneCanvas ambient>`: it draws the active
   * group's guide with handles that drag, puts drawn shapes into the active
   * group while {@link drawsInto} holds (the `insertInto` dep), and keeps a path that is its own image
   * under its group symmetric while its anchors are edited (the
   * `pathSymmetry` dep). Built once per controller.
   */
  readonly contribution: SurfaceContribution;
}

/** Options for {@link createSymmetry}. */
export interface CreateSymmetryOptions {
  guide?: SymmetryGuideStyle;
}

const GRAB_HANDLE_ID = 'symmetry.grabHandle';
const grabHandle: Action = {
  id: GRAB_HANDLE_ID,
  label: 'Grab symmetry handle',
  invoker: { timing: 'immediate', run: () => {} },
  enabled: () => true as const,
};

const onHandle = hitPredicate((hit) => (hit as { kind?: string } | null | undefined)?.kind === SYMMETRY_HANDLE_KIND);

/** Live symmetry for `scene`. Pass `symmetryRegistry` to the scene too, so its groups save. */
export function createSymmetry(scene: Scene<unknown, string, unknown>, opts: CreateSymmetryOptions = {}): SymmetryController {
  let activeId: NodeId | null = null;
  let drawing = true;
  const listeners = createEmitter();
  const notify = () => listeners.emit();
  // While anyone listens, every scene change may be an Undo, a Redo or another edit of the active group, and a scroll
  // moves the shown center `read` answers.
  let offScene: (() => void) | null = null;
  let heard: NodeId | null = null;
  const onScene = () => {
    const now = ctrl.active();
    if (now === null && heard === null) return;
    heard = now;
    notify();
  };
  const subscribe = (listener: () => void): (() => void) => {
    const off = listeners.subscribe(listener);
    if (offScene === null) {
      heard = ctrl.active();
      const offDoc = scene.subscribe(onScene);
      const offScroll = scene.scroll.subscribe(onScene);
      offScene = () => {
        offDoc();
        offScroll();
      };
    }
    return () => {
      off();
      if (listeners.size === 0 && offScene !== null) {
        offScene();
        offScene = null;
      }
    };
  };

  /** Apply `change` to group `id`, answering whether it wrote anything. */
  const write = (id: NodeId, change: SymmetryChange): boolean => {
    const node = scene.get(id);
    if (!node || !isSymmetryGroup(scene, id)) return false;
    let wrote = false;
    if (change.spec) {
      const now = symmetrySpecOf(node.data);
      const stored: unknown = (node.data as { symmetry?: unknown } | null | undefined)?.symmetry;
      // Fields this version does not read stay as the file had them.
      const spec = { ...(typeof stored === 'object' && stored !== null ? stored : {}), ...change.spec };
      if (!deepEqual(symmetrySpecOf({ symmetry: spec }), now)) {
        scene.update(id, { data: { ...(node.data as object), symmetry: spec } });
        wrote = true;
      }
    }
    const at = change.center && centerUnder(scene, change.center, node.parent);
    if (!at) return wrote;
    const { x, y } = centerOfPose(node.pose);
    const box = node.pose as { x?: number; y?: number };
    const pose = { ...box, x: (box.x ?? 0) + (at.x - x), y: (box.y ?? 0) + (at.y - y) };
    if (deepEqual(pose, node.pose)) return wrote;
    if (composesFrames(scene.composition) && heldInFrame(scene, id).length > 0) {
      const adapter = scenePoseAdapter(scene);
      const moved = { ...adapter, getPose: (key: string) => key === id ? pose : adapter.getPose(key) };
      if (!frameInverts(moved, id, scene.composition)) return wrote;
    }
    keepContentsPut(scene, id, () => scene.setPose(id, pose));
    return true;
  };

  const ctrl: SymmetryController = {
    scene,
    active: () => (isSymmetryGroup(scene, activeId) ? activeId : null),
    setActive(id) {
      if (id === activeId) return;
      activeId = id;
      heard = ctrl.active();
      notify();
    },
    drawsInto: () => drawing,
    setDrawsInto(on) {
      drawing = on;
    },
    subscribe,
    create({ center, symmetry, layer, parent }) {
      const parentLayer = parent == null ? undefined : scene.get(parent)?.layer;
      const id = scene.add(symmetryGroupSpec({
        layer: layer ?? parentLayer ?? insertLayerOf(scene) ?? 'default', center: centerUnder(scene, center, parent ?? null) ?? center,
        ...(symmetry ? { symmetry } : {}),
        ...(parent !== undefined ? { parent } : {}),
      }) as never);
      ctrl.setActive(id);
      return id;
    },
    read: (id) => symmetryOf(scene, id),
    update(id, change, label = 'Change symmetry') {
      scene.batch(label, () => write(id, change));
    },
    preview(id, change) {
      scene.untracked(() => write(id, change));
    },
    bake: (id) => bakeSymmetry(scene, id),
    contribution: undefined as unknown as SurfaceContribution,
  };

  (ctrl as { contribution: SurfaceContribution }).contribution = symmetryContribution(ctrl, opts);
  return ctrl;
}

/** The canvas entry for `ctrl`: see {@link SymmetryController.contribution}. */
function symmetryContribution(ctrl: SymmetryController, opts: CreateSymmetryOptions): SurfaceContribution {
  const { scene } = ctrl;
  const guide = createSymmetryGuideLayer({
    current() {
      const id = ctrl.active();
      const g = symmetryOf(scene, id);
      if (g === null || id === null) return null;
      const parallax = scene.layers.find((layer) => layer.id === scene.get(id)?.layer)?.parallax;
      const state = { group: id, ...g, ...(parallax ? { parallax } : {}) };
      // A locked group takes no edit, so its guide offers no handle.
      if (scene.isLocked(id)) return { ...state, locked: true };
      // Only the angle knob reads the reach, and only a kind with an axis shows one.
      return hasAxis(g.spec) ? { ...state, reach: reachFrom(scene, id, g.center) } : state;
    },
    subscribe: ctrl.subscribe,
  }, opts.guide);

  const action = inPlane(createSymmetryHandleAction(ctrl), (_deps, affordance) => {
    const press = affordance?.payload as SymmetryHandlePress | undefined;
    return press ? scene.get(press.group as NodeId)?.layer : undefined;
  });
  return {
    id: 'weasel-symmetry',
    eligibility: { claimed: [SYMMETRY_GUIDE_ID] },
    deps: {
      insertInto: (below) => ({ get: () => (ctrl.drawsInto() ? ctrl.active() : null) ?? below()?.get() ?? null }),
      // A path in no symmetry group is left to whatever answered for it before.
      pathSymmetry: (below) => ({
        transforms: (pathId: string) => {
          const g = symmetryGroupOf(scene, pathId);
          return g === null ? below()?.transforms(pathId) ?? [] : editSymmetries(scene, g);
        },
      }),
    },
    actions: [action, grabHandle],
    bindings: [
      { spec: { kind: 'drag', target: { kindOf: onHandle }, mods: ANY_MODS }, actionId: SYMMETRY_HANDLE_ACTION_ID, opts: { id: 'weasel-symmetry.drag' } },
      // A handle's claim bars every other binding for the whole press, so its
      // pointer-down and a click that never becomes a drag need one too.
      { spec: { kind: 'pointerDown', target: `affordance:${SYMMETRY_HANDLE_KIND}`, mods: ANY_MODS }, actionId: GRAB_HANDLE_ID, opts: { id: 'weasel-symmetry.pointerDown' } },
      { spec: { kind: 'click', target: `affordance:${SYMMETRY_HANDLE_KIND}`, mods: ANY_MODS }, actionId: GRAB_HANDLE_ID, opts: { id: 'weasel-symmetry.click' } },
    ],
    attach: (api) => {
      const off = api.registerLayer(guide);
      api.requestRedraw();
      return off;
    },
  };
}
