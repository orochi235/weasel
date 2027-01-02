import {
  asNodeId,
  createScene,
  type DerivePathFn,
  type DerivePoseFn,
  effectivePose,
  nodeAsShown,
  type RectPose,
  sceneToAdapter,
} from '@weasel-js/core';
import * as coreOps from '@weasel-js/core/ops';
import { linePath } from '@weasel-js/geom';
import type { Op } from '@weasel-js/history';
import { centerOf as center, leaderBetween, patchAt } from '@weasel-js/loupe';
import {
  BODY_SIZE,
  GLASS_POSE_KEY,
  LEADER_PATH_KEY,
  LENS_DEFAULTS,
  type LensAim,
  type LensBodyData,
  type LensIds,
  type LensNodeData,
  type LensScene,
  type LensSettings,
  type LoupePoint,
} from './lensTypes';

const factorOf = (node: { data: unknown }): number => {
  const data = node.data as LensNodeData<unknown> | undefined;
  return data?.role === 'lens-body' ? data.factor : LENS_DEFAULTS.factor;
};

const glassPose: DerivePoseFn<RectPose, unknown, string> = (_node, deps) => {
  const body = deps[0];
  return body === undefined ? null : patchAt(body.pose, factorOf(body.node), center(body.pose));
};

/** Joins the body's rim to the reticle's, or nothing while they overlap. */
const leaderPath: DerivePathFn<RectPose, unknown, string> = (_node, deps) => {
  const [body, reticle] = deps;
  if (body === undefined || reticle === undefined) return null;
  const data = body.node.data as LensNodeData<unknown> | undefined;
  const shape = data?.role === 'lens-body' ? data.shape : 'circle';
  const leader = leaderBetween({ box: body.pose, shape }, { box: reticle.pose, shape });
  return leader && linePath(leader.from, leader.to);
};

/** The functions a lens scene's nodes carry, by key: what a restored history resolves them against. */
export const LENS_REGISTRY = {
  derivePose: { [GLASS_POSE_KEY]: glassPose },
  derivePath: { [LEADER_PATH_KEY]: leaderPath },
};

/** An empty lens scene, with its `lenses` layer and the registry its derived poses and paths resolve through. */
export function createLensScene<C>(): LensScene<C> {
  return createScene<LensNodeData<C>, 'lenses', RectPose>({
    systemLayers: [{ id: 'lenses' }],
    registry: LENS_REGISTRY,
  });
}

const idsFor = (lensId: string): LensIds => ({
  lensId,
  body: asNodeId(`${lensId}:body`),
  reticle: asNodeId(`${lensId}:reticle`),
  leader: asNodeId(`${lensId}:leader`),
});

/** Inserts a lens: body centered at `at.body`, reticle centered at `at.reticle`, and the leader joining them. */
export function addLensOps<C>(
  _scene: LensScene<C>,
  lensId: string,
  at: { body: LoupePoint; reticle: LoupePoint },
  settings: Partial<LensSettings<C>> = {},
): Op[] {
  const ids = idsFor(lensId);
  const merged = { ...LENS_DEFAULTS, ...settings } as LensSettings<C>;
  const label = 'add lens';
  const base = { layer: 'lenses', kind: 'mark' } as const;
  const body = patchAt({ x: 0, y: 0, width: BODY_SIZE, height: BODY_SIZE }, 1, at.body);
  return [
    coreOps.insert({
      label,
      node: {
        ...base,
        id: ids.body,
        pose: body,
        data: { ...merged, role: 'lens-body', lensId } satisfies LensBodyData<C>,
      },
    }),
    coreOps.insert({
      label,
      node: {
        ...base,
        id: ids.reticle,
        pose: patchAt(body, merged.factor, at.reticle),
        data: { role: 'lens-reticle', lensId },
        derivePose: glassPose,
        ...(merged.aim === 'glass' ? { dependsOn: [ids.body] } : {}),
      },
    }),
    coreOps.insert({
      label,
      node: {
        ...base,
        id: ids.leader,
        pose: { x: 0, y: 0, width: 0, height: 0 },
        data: { role: 'lens-leader', lensId },
        // It ends on the reticle's center, so a press there would take it.
        pickable: false,
        dependsOn: [ids.body, ids.reticle],
        derivePath: leaderPath,
      },
    }),
  ];
}

/** The ids of the lens a node belongs to, or null when it is not a lens node. */
export function lensIdsOf<C>(scene: LensScene<C>, nodeId: string): LensIds | null {
  const data = scene.get(asNodeId(nodeId))?.data;
  return data === undefined ? null : idsFor(data.lensId);
}

/** Every lens in the scene, in render order. */
export function lensesOf<C>(scene: LensScene<C>): readonly LensIds[] {
  const out: LensIds[] = [];
  for (const node of scene.renderOrderNodes()) {
    if (node.data.role === 'lens-body') out.push(idsFor(node.data.lensId));
  }
  return out;
}

/** `ids` widened to every node of each lens they touch. Ids outside the scene are dropped. */
export function lensClosure<C>(scene: LensScene<C>, ids: readonly string[]): string[] {
  const out = new Set<string>();
  for (const id of ids) {
    const lens = lensIdsOf(scene, id);
    if (lens !== null) for (const n of [lens.body, lens.reticle, lens.leader]) out.add(n);
  }
  return [...out];
}

function bodyOf<C>(scene: LensScene<C>, lensId: string): LensBodyData<C> | null {
  const data = scene.get(idsFor(lensId).body)?.data;
  return data?.role === 'lens-body' ? data : null;
}

/** A lens's settings, read off its body; null when no such lens is up. */
export function settingsOf<C>(scene: LensScene<C>, lensId: string): LensSettings<C> | null {
  return settingsFrom(bodyOf(scene, lensId));
}

/** The settings used to draw a lens, including an in-flight zoom. */
export function shownSettingsOf<C>(scene: LensScene<C>, lensId: string): LensSettings<C> | null {
  const body = scene.get(idsFor(lensId).body);
  return settingsFrom(body && nodeAsShown(scene.overrides, body).data);
}

function settingsFrom<C>(data: LensNodeData<C> | undefined | null): LensSettings<C> | null {
  if (data?.role !== 'lens-body') return null;
  const { role: _role, lensId: _id, ...settings } = data;
  return settings;
}

/** A lens's reticle box centered on `at`, at the patch its body shows now: what a Follow reticle is held at. Sized
 *  from the body rather than the reticle, whose held pose keeps the size of the factor it was held under. Null when
 *  the lens is gone. */
export function reticleAt<C>(scene: LensScene<C>, lensId: string, at: LoupePoint): RectPose | null {
  const ids = idsFor(lensId);
  const body = scene.get(ids.body);
  if (!body || !scene.get(ids.reticle)) return null;
  return patchAt(effectivePose(scene, body), factorOf(nodeAsShown(scene.overrides, body)), at);
}

/** The node that moves a lens: under Glass its body, which its reticle derives from; under any other aim its reticle.
 *  Null when the lens is gone. */
export function aimedNodeOf<C>(scene: LensScene<C>, lensId: string): string | null {
  const ids = idsFor(lensId);
  const aim = bodyOf(scene, lensId)?.aim;
  if (aim === undefined) return null;
  return aim === 'glass' ? ids.body : ids.reticle;
}

/** The aimed node of a lens (see {@link aimedNodeOf}) and its pose centered on `at`: a body keeps its size, a reticle
 *  is sized as {@link reticleAt} sizes it. Null when the lens is gone. */
export function aimAt<C>(
  scene: LensScene<C>,
  lensId: string,
  at: LoupePoint,
  bodyBase?: RectPose,
): { id: string; pose: RectPose } | null {
  const id = aimedNodeOf(scene, lensId);
  const body = scene.get(idsFor(lensId).body);
  if (id === null || !body) return null;
  if (id === body.id) return { id, pose: patchAt(bodyBase ?? body.pose, 1, at) };
  const pose = reticleAt(scene, lensId, at);
  return pose === null ? null : { id, pose };
}

/** Commits `held`, the pose a hold puts a node at, as one transform, so the node stays there once the hold is
 *  dropped. Nothing when `held` is null or its node is gone. */
export function keepHeldOps<C>(
  scene: LensScene<C>,
  held: { id: string; pose: RectPose } | null,
  label: string,
): Op[] {
  const node = held && scene.get(held.id as never);
  return node && held
    ? [
        coreOps.setPose({
          id: node.id,
          from: node.pose,
          to: { ...node.pose, ...patchAt(node.pose, 1, center(held.pose)) },
          label,
        }),
      ]
    : [];
}

/** The shape a lens's body, and so its reticle, is drawn in; null when the lens is gone. */
export function lensShapeOf<C>(
  scene: LensScene<C>,
  lensId: string,
): LensSettings<C>['shape'] | null {
  return bodyOf(scene, lensId)?.shape ?? null;
}

/** Writes a patch to the body's settings. Aim has its own entry point, `setAimOps`. A new factor resizes a pinned or
 *  Follow reticle to the patch it now shows; a Glass one derives it. */
export function setLensOps<C>(
  scene: LensScene<C>,
  lensId: string,
  patch: Partial<Omit<LensSettings<C>, 'aim'>> & { aim?: never },
): Op[] {
  if (Object.hasOwn(patch, 'aim')) throw new TypeError('Use setAimOps to change the lens aim.');
  const from = bodyOf(scene, lensId);
  if (from === null) return [];
  const ids = idsFor(lensId);
  const label = 'set lens';
  const ops: Op[] = [
    coreOps.setData<LensNodeData<C>>({
      id: ids.body,
      from,
      to: { ...from, ...patch },
      label,
    }),
  ];
  const body = scene.get(ids.body);
  const reticle = scene.get(ids.reticle);
  const factor = patch.factor ?? from.factor;
  if (factor !== from.factor && from.aim !== 'glass' && body && reticle) {
    const to = patchAt(body.pose, factor, center(reticle.pose));
    ops.push(coreOps.setPose({ id: ids.reticle, from: reticle.pose, to, label }));
  }
  return ops;
}

/** Applies lens ops to `scene` as one recorded edit, the way the lens canvas writes its own. */
export function applyLensOps<C>(scene: LensScene<C>, ops: readonly Op[]): void {
  if (ops.length > 0) sceneToAdapter(scene).applyOps([...ops], 'lens');
}

/** Switches aim. Entering Glass makes the reticle derive from the body; leaving it plants the reticle where it was drawn. */
export function setAimOps<C>(scene: LensScene<C>, lensId: string, to: LensAim): Op[] {
  const from = bodyOf(scene, lensId);
  if (from === null || from.aim === to) return [];
  const label = 'set lens aim';
  const ids = idsFor(lensId);
  const ops: Op[] = [
    coreOps.setData<LensNodeData<C>>({ id: ids.body, from, to: { ...from, aim: to }, label }),
  ];
  if (to === 'glass') {
    ops.push(coreOps.setDependsOn({ id: ids.reticle, from: undefined, to: [ids.body], label }));
  } else if (from.aim === 'glass') {
    const reticle = scene.get(ids.reticle);
    if (reticle !== undefined) {
      ops.push(
        coreOps.setPose({
          id: ids.reticle,
          from: reticle.pose,
          to: effectivePose(scene, reticle),
          label,
        }),
      );
    }
    ops.push(coreOps.setDependsOn({ id: ids.reticle, from: [ids.body], to: undefined, label }));
  }
  return ops;
}
