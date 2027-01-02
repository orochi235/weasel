/**
 * The lens actions, and the Loupe keymap their keys live in. Every key is a
 * plain key inside the keymap, so a story's own typing never reaches a lens:
 * only the leader, Alt+L, opens it.
 *
 * Free of React so the actions can be tested without a DOM.
 */

import type { RectPose } from '@weasel-js/core';
import * as coreOps from '@weasel-js/core/ops';
import { held, type KeySpec, key } from '@weasel-js/gestures';
import type { Op } from '@weasel-js/history';
import { LOUPE_FACTOR_MAX, LOUPE_FACTOR_MIN, LOUPE_FACTOR_STOPS, patchAt } from '@weasel-js/loupe';
import { sameList } from '@weasel-js/registry';
import type { Action, Contribution, GestureBinding, NodeId } from '@weasel-js/routing';
import {
  ActionDisabledReason,
  ANY_MODS,
  createKeymapContribution,
  defineAction,
} from '@weasel-js/routing';
import type {} from '../../actionParamSchema';
import { lensActionFactory, type Patch } from './lensActionFactory';
import {
  aimedNodeOf,
  keepHeldOps,
  lensClosure,
  lensesOf,
  lensIdsOf,
  setAimOps,
  settingsOf,
} from './lensScene';
import type {
  LensAim,
  LensReadout,
  LensScene,
  LensSettings,
  LensSourceKind,
  LensView,
  LoupePoint,
} from './lensTypes';

/** What the lens actions do to the host's lenses. Every member is read on each
 *  invocation, so one stable object serves the life of the registration. */
export interface LensActionApi<C> {
  /** The focused or selected lens, else the most recently added; null with none up. */
  current(): string | null;
  /** Adds a lens, at `at` or wherever the host puts one; null when `MAX_LENSES` are up. */
  add(at?: LoupePoint): string | null;
  apply(ops: readonly Op[]): void;
  scene: LensScene<C>;
  /** Moves a lens, the current one unless named, to the client point through `scene.overrides.hold()`: its reticle,
   *  or under Glass its body. */
  follow(client: LoupePoint, lensId?: string): void;
  /** The pose `follow` holds the lens at, and on which node; null while it holds none. What the quick key's release
   *  and Pinned commit, so another writer's preview is never written to history. Absent, they commit the folded
   *  override on the lens's aimed node. */
  heldPose?(lensId: string): { id: string; pose: RectPose } | null;
  /** Captures a restoration of this lens's current Follow point, while its aim stays the same. */
  rememberFollow?(lensId: string): (() => void) | undefined;
  /** Lets go of the lens's reticle that `follow` holds, leaving any other writer's override on it and every other
   *  lens's hold. */
  unfollow(lensId: string): void;
  /** `true`, or the reason the source is unavailable. */
  sourceAvailable(kind: LensSourceKind): true | string;
  /** `true`, or why the lens cannot draw the readout; a readout already on can always be turned off. Absent, every
   *  readout is offered. */
  readoutAvailable?(readout: LensReadout): true | string;
  /** Opens the host's compare menu on a lens; absent while the host has none, and `loupe.compare.menu` is disabled. */
  openCompareMenu?(lensId: string): void;
  /** The lens latched on to follow the pointer, while it is up; absent or null, none is. */
  latched?(): string | null;
}

/** Each Live lens is a whole second render, so the count is capped. */
export const MAX_LENSES = 8;

/** Every lens action's id, by short name. */
export const LENS_ACTION_IDS = {
  add: 'loupe.add',
  quick: 'loupe.quick',
  close: 'loupe.close',
  pinned: 'loupe.aim.pinned',
  follow: 'loupe.aim.follow',
  glass: 'loupe.aim.glass',
  followMove: 'loupe.follow',
  seam: 'loupe.seam',
  live: 'loupe.source.live',
  pixels: 'loupe.source.pixels',
  dpr: 'loupe.dpr.next',
  swap: 'loupe.view.swap',
  split: 'loupe.view.split',
  difference: 'loupe.view.difference',
  opposite: 'loupe.compare.opposite',
  compareMenu: 'loupe.compare.menu',
  clearCompare: 'loupe.compare.clear',
  token: 'loupe.readout.token',
  contrast: 'loupe.readout.contrast',
  grid: 'loupe.readout.grid',
  zoomIn: 'loupe.factor.in',
  zoomOut: 'loupe.factor.out',
} as const;

/** A lens action's id: one of {@link LENS_ACTION_IDS}' values. */
export type LensActionId = (typeof LENS_ACTION_IDS)[keyof typeof LENS_ACTION_IDS];

/** The key, outside the Loupe keymap, that opens a Glass lens at the pointer, carries it while held, and closes it
 *  on a tap. */
export const QUICK_KEY = 'F2';

/** A press of the quick key shorter than this is a tap: on an open quick lens, it closes it. */
export const QUICK_TAP_MS = 250;

/** The Loupe keymap's keys, by action. */
export const LENS_KEYS: Partial<Record<LensActionId, string>> = {
  'loupe.add': 'l',
  'loupe.close': 'Shift+L',
  'loupe.aim.pinned': 'p',
  'loupe.aim.follow': 'f',
  'loupe.aim.glass': 'b',
  'loupe.source.live': 'v',
  'loupe.source.pixels': 'x',
  'loupe.dpr.next': 'r',
  'loupe.view.swap': 's',
  'loupe.view.split': '\\',
  'loupe.view.difference': 'd',
  'loupe.compare.opposite': 'o',
  'loupe.compare.menu': 'k',
  'loupe.compare.clear': 'Shift+O',
  'loupe.readout.token': 't',
  'loupe.readout.contrast': 'c',
  'loupe.readout.grid': 'g',
  'loupe.factor.in': '=',
  'loupe.factor.out': '-',
};

/** Matched by code: Alt changes the character a key produces on macOS. */
export const LOUPE_LEADER: KeySpec & { code: string } = { ...key('Alt+L'), code: 'KeyL' };

const DPR_CYCLE: readonly (readonly number[])[] = [[1], [2], [1, 2]];
/** The least and greatest factor a lens zooms to, and the factors the zoom keys and the rim's zoom stop at. */
export const FACTOR_MIN = LOUPE_FACTOR_MIN;
export const FACTOR_MAX = LOUPE_FACTOR_MAX;
export const FACTOR_STOPS = LOUPE_FACTOR_STOPS;

/** The DPR set after `dprs`: 1× → 2× → 1×|2× → 1×. */
function nextDprs(dprs: readonly number[]): readonly number[] {
  const at = DPR_CYCLE.findIndex((d) => sameList(d, dprs));
  return DPR_CYCLE[(at + 1) % DPR_CYCLE.length] as readonly number[];
}

const toggled = <T>(list: readonly T[], item: T): T[] =>
  list.includes(item) ? list.filter((x) => x !== item) : [...list, item];

/** The next stop past `factor` in direction `dir`, so a factor between stops steps to the one beside it rather than
 *  off the stops; past the last stop, the end of the range. */
function stepped(factor: number, dir: 1 | -1): number {
  const next =
    dir > 0
      ? FACTOR_STOPS.find((s) => s > factor)
      : [...FACTOR_STOPS].reverse().find((s) => s < factor);
  return next ?? (dir > 0 ? FACTOR_MAX : FACTOR_MIN);
}

/** Source, DPR, view, comparison, readout and factor: each a write to the lens's settings. */
function settingActions<C>(api: LensActionApi<C>, comparisons: { opposite: () => C }): Action[] {
  const { on, set } = lensActionFactory(api);
  const ids = LENS_ACTION_IDS;
  const readout = (r: LensReadout) =>
    [
      (s: LensSettings<C>) => ({ readouts: toggled(s.readouts, r) }),
      (s: LensSettings<C>) => (s.readouts.includes(r) ? true : (api.readoutAvailable?.(r) ?? true)),
    ] as const;
  const source = (kind: LensSourceKind) =>
    [() => ({ source: kind }), () => api.sourceAvailable(kind)] as const;
  const view =
    (v: LensView): Patch<C> =>
    () => ({ view: v });
  return [
    set(ids.live, 'Source: live', ...source('live')),
    set(ids.pixels, 'Source: pixels', ...source('pixels')),
    set(ids.dpr, 'Next DPR', (s) => ({ dprs: nextDprs(s.dprs) })),
    set(ids.swap, 'View: swap', view('swap')),
    set(ids.split, 'View: split', view('split')),
    set(ids.difference, 'View: difference', view('difference')),
    set(ids.opposite, 'Compare: opposite', () => ({ compare: comparisons.opposite() })),
    on(
      ids.compareMenu,
      'Compare with…',
      (lensId) => api.openCompareMenu?.(lensId),
      () => (api.openCompareMenu ? true : ActionDisabledReason.NotApplicable),
    ),
    set(ids.clearCompare, 'Compare: clear', () => ({ compare: null })),
    set(ids.token, 'Readout: token', ...readout('token')),
    set(ids.contrast, 'Readout: contrast', ...readout('contrast')),
    set(ids.grid, 'Readout: grid', ...readout('grid')),
    set(ids.zoomIn, 'Zoom in', (s) => ({ factor: stepped(s.factor, 1) })),
    set(ids.zoomOut, 'Zoom out', (s) => ({ factor: stepped(s.factor, -1) })),
  ];
}

/** The pose `api`'s own hold puts a lens at (see {@link LensActionApi.heldPose}). */
function heldPoseOf<C>(
  api: LensActionApi<C>,
  lensId: string,
): { id: string; pose: RectPose } | null {
  if (api.heldPose) return api.heldPose(lensId);
  const id = aimedNodeOf(api.scene, lensId);
  const pose = id === null ? undefined : api.scene.overrides.read(id as never)?.pose;
  return id === null || pose === undefined ? null : { id, pose };
}

/** Commits a Follow reticle's held pose as one step with the switch to Pinned. */
function pinOps<C>(api: LensActionApi<C>, lensId: string, from: LensSettings<C>): Op[] {
  const { scene } = api;
  const held = from.aim === 'follow' ? heldPoseOf(api, lensId) : null;
  const ops = setAimOps(scene, lensId, 'pinned');
  if (held?.id === lensIdsOf(scene, `${lensId}:body`)?.reticle)
    ops.push(...keepHeldOps(scene, held, 'set lens aim'));
  return ops;
}

/** Opens a Glass lens at the pointer, as one undo step: the add, and the move onto its reticle. The quick key's
 *  lens and a latched one both open here. */
export function openGlass<C>(api: LensActionApi<C>): string | null {
  const { scene } = api;
  const label = 'open quick lens';
  return scene.batch(label, () => {
    const lensId = api.add();
    const ids = lensId === null ? null : lensIdsOf(scene, `${lensId}:body`);
    const body = ids && scene.get(ids.body);
    const reticle = ids && scene.get(ids.reticle);
    if (lensId === null || !body || !reticle) return lensId;
    const at = {
      x: reticle.pose.x + reticle.pose.width / 2,
      y: reticle.pose.y + reticle.pose.height / 2,
    };
    api.apply([
      coreOps.setPose({ id: body.id, from: body.pose, to: patchAt(body.pose, 1, at), label }),
      ...setAimOps(scene, lensId, 'glass'),
    ]);
    return lensId;
  });
}

/** Closes a lens: its leader, reticle and body as one undo step, and any pose a Follow reticle holds. */
export function closeLens<C>(api: LensActionApi<C>, lensId: string): void {
  const { scene } = api;
  // Leader first: it depends on both of the others.
  const ids = lensClosure(scene, [`${lensId}:body`]).reverse();
  const nodes = ids.flatMap((id) => scene.get(id as NodeId) ?? []);
  api.apply(nodes.map((node) => coreOps.delete({ node, label: 'close lens' })));
  // A held pose would otherwise outlive the node, and `follow` holds under any aim the quick key carries.
  api.unfollow(lensId);
}

/** Pinned, Follow and Glass, each declining on a lens that already has it. */
function aimActions<C>(api: LensActionApi<C>): Action[] {
  const { scene } = api;
  const { on } = lensActionFactory(api);
  const aimTo = (aim: LensAim) => (s: LensSettings<C>) =>
    s.aim === aim ? ActionDisabledReason.NotApplicable : true;
  const pinned = on(
    LENS_ACTION_IDS.pinned,
    'Aim: pinned',
    (lensId, s) => {
      api.apply(pinOps(api, lensId, s));
      // After the write lands, or the scene answers with the old pose in between.
      if (s.aim === 'follow') api.unfollow(lensId);
    },
    aimTo('pinned'),
  );
  const follow = on(
    LENS_ACTION_IDS.follow,
    'Aim: follow',
    (lensId) => api.apply(setAimOps(scene, lensId, 'follow')),
    aimTo('follow'),
  );
  const glass = on(
    LENS_ACTION_IDS.glass,
    'Aim: glass',
    (lensId, s) => {
      api.apply(setAimOps(scene, lensId, 'glass'));
      if (s.aim === 'follow') api.unfollow(lensId);
    },
    aimTo('glass'),
  );
  return [pinned, follow, glass];
}

/** Add, close, the aims, and the quick lens. */
function lensLifeActions<C>(api: LensActionApi<C>): Action[] {
  const { scene } = api;
  const { on } = lensActionFactory(api);
  const add: Action = {
    id: LENS_ACTION_IDS.add,
    label: 'Add lens',
    group: 'loupe',
    enabled: () =>
      lensesOf(scene).length >= MAX_LENSES ? `At most ${MAX_LENSES} lenses at once` : true,
    invoker: { timing: 'immediate', run: () => void api.add() },
  };
  const close = on(LENS_ACTION_IDS.close, 'Close lens', (lensId) => closeLens(api, lensId));
  // The quick lens while its key is down: it follows the pointer whatever its aim.
  let carried: string | null = null;
  // An undo can take the carried lens away while the key is still down; the latched lens then follows again.
  const carriedUp = () => (carried !== null && settingsOf(scene, carried) ? carried : null);
  // `held`: the reticle keeps following through a drag, which a plain hover stands down for.
  const followMove: Action = defineAction({
    id: LENS_ACTION_IDS.followMove,
    label: 'Follow the pointer',
    group: 'loupe',
    defaultBinding: [
      {
        spec: { kind: 'hover', held: 'optional', mods: ANY_MODS },
        opts: { id: `${LENS_ACTION_IDS.followMove}.hover` },
      },
    ],
    enabled: () => {
      if (carriedUp() !== null || (api.latched?.() ?? null) !== null) return true;
      const lensId = api.current();
      const aim = lensId === null ? null : settingsOf(scene, lensId)?.aim;
      return aim === 'follow' ? true : ActionDisabledReason.NotApplicable;
    },
    invoker: {
      timing: 'immediate',
      run(_deps, params) {
        if (params?.clientX === undefined || params.clientY === undefined) return;
        api.follow(
          { x: params.clientX, y: params.clientY },
          carriedUp() ?? api.latched?.() ?? undefined,
        );
      },
    },
  });
  // The lens the quick key opened, which a tap of it closes; one per host.
  let quickLens: string | null = null;
  const quick: Action = {
    id: LENS_ACTION_IDS.quick,
    label: 'Quick lens',
    group: 'loupe',
    scope: 'hotkey',
    defaultBinding: [{ spec: held(QUICK_KEY), opts: { id: LENS_ACTION_IDS.quick } }],
    invoker: {
      timing: 'ongoing',
      start() {
        const pressed = performance.now();
        const open = quickLens !== null && settingsOf(scene, quickLens) ? quickLens : null;
        const lensId = open ?? openGlass(api);
        if (lensId === null) return {};
        const alreadyHeld = heldPoseOf(api, lensId) !== null;
        const restore = alreadyHeld ? api.rememberFollow?.(lensId) : undefined;
        quickLens = lensId;
        carried = lensId;
        return {
          onEnd: (_ctx, reason) => {
            carried = null;
            const tap = reason === 'commit' && performance.now() - pressed < QUICK_TAP_MS;
            if (open !== null && tap) {
              closeLens(api, lensId);
              quickLens = null;
              return;
            }
            // Where the pointer carried it, and the reticle with it under Glass.
            const held = reason === 'commit' ? heldPoseOf(api, lensId) : null;
            api.apply(keepHeldOps(scene, held, 'move quick lens'));
            if (settingsOf(scene, lensId)?.aim === 'follow') return;
            if (!alreadyHeld) api.unfollow(lensId);
            else if (reason !== 'commit') restore?.();
          },
        };
      },
    },
  };
  return [add, close, ...aimActions(api), followMove, quick];
}

/** The lens actions over `api`; `comparisons.opposite` is what the opposite-mode preset compares against. */
export function createLensActions<C>(
  api: LensActionApi<C>,
  comparisons: { opposite: () => C },
): readonly Action[] {
  return [...lensLifeActions(api), ...settingActions(api, comparisons)];
}

/** The Loupe keymap and its leader, carrying `actions`. Each binding's id is
 *  its action's id, which is what a host rebinds it by. */
export function createLoupeKeymap(actions: readonly Action[]): Contribution<never>[] {
  const bindings: GestureBinding[] = [];
  for (const a of actions) {
    const k = LENS_KEYS[a.id as LensActionId];
    if (k !== undefined) bindings.push({ spec: key(k), actionId: a.id, opts: { id: a.id } });
  }
  return createKeymapContribution({
    id: 'loupe',
    label: 'Loupe',
    leader: LOUPE_LEADER,
    bindings,
    actions,
  });
}
