import { identityKeyOf } from '@weasel-js/registry';
import { useInsertionEffect, useMemo, type RefObject } from 'react';
import { useLatest } from '@weasel-js/react';
import type { SelectionApi, WorldPoint } from '@weasel-js/routing';
import { asNodeId, type Scene } from 'core/scene/types';
import { pressTarget } from 'canvas/hitTargets/pressTarget';
import type { ScenePickSourceOptions } from 'canvas/picking/scenePickSource';
import type { PickingView } from 'core/adapters/types';
import type { EnteredGroupApi } from '../deps/enteredGroup';
import type { InsertNodeFactories } from '../deps/insertFactories';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import type { Tool } from 'tools/overlayBinding';
import type { SceneCanvasAdapter } from '../sceneAdapter/sceneAdapter';
import type { SurfaceContribution } from '../extension/surfaceContribution';
import type { BoundsConstraint } from 'interactions/gestures/types';
import { presetOwnToolPools, presetResizeBehaviors, type EnabledPresets, type FeaturePreset, type PresetBuild } from './features';
import { mergeByKey } from './presetMerge';
import type { SceneCanvasSelectTool } from './selectToolProps';
import type { SceneCanvasToolOptions } from './toolProps';

/** The canvas's pickers, as a press reads them. */
export interface CanvasPickers {
  /** Every id under `world` a press routed to `viewId`'s view (the surface's, absent) lands on, back to front. */
  everyIn(world: WorldPoint, viewId?: string | null): string[];
  /** The one id a bare press there settles on, or null. */
  bestIn(world: WorldPoint, viewId?: string | null): string | null;
  /** The nodes a range press from `from` to `to` covers, walking the scene as this canvas paints it. */
  between(from: string, to: string, viewId?: string | null): readonly string[];
  /** `id`'s world box as the chrome draws it in `viewId`'s view (the surface's, absent), or null. */
  boundsOf(id: string, viewId?: string | null): Bounds | null;
  /** Whether `id` takes hits: what a region select may take, as a press may. */
  reachable(id: string): boolean;
  /** The node selecting a hit on `id` selects, inside the entered group, as a click picks. */
  targetOf(id: string): string;
  /** The composed paint alpha, where the canvas fades anything, so a region select passes over what is painted
   *  at zero; absent, everything paints whole. */
  alphaOf(): ((id: string) => number) | undefined;
  /** What `view` (the surface's, absent) draws each node as, so a region select takes a group drawn as one box as
   *  one item, as a press does; undefined for a view whose drawing this canvas does not hold. */
  lodFor(view?: PickingView): ScenePickSourceOptions<unknown>['lod'];
}

/** What a canvas hands a preset's `build`: `toolOptions`, and everything else read live, so a tool built once
 *  reads the canvas as it is when a gesture runs. The getters see the current render during a build or preset component render, and the committed canvas at dispatch. */
export interface PresetBuildContext {
  scene(): Scene<unknown, string, unknown>;
  /** The adapter the canvas's tools and actions drive. */
  adapter(): SceneCanvasAdapter<unknown, string, unknown>;
  poseDescriptor(): PoseDescriptor<unknown>;
  readonly pick: CanvasPickers;
  /** `<SceneCanvas toolOptions>`, stable while its entries' fields are. */
  readonly toolOptions: SceneCanvasToolOptions;
  /** The canvas's selection. */
  selection(): SelectionApi;
  /** `<SceneCanvas selectTool>`, with `extendClickLocked` set while a path's anchors are edited. */
  selectTool(): SceneCanvasSelectTool<unknown> & { extendClickLocked?: () => boolean };
  /** The enabled presets' `resizeBehaviors`, in preset order. */
  resizeBehaviors(): readonly BoundsConstraint[];
  /** Ask for a frame: for a tool whose preview changes between pointer events, as a polygon's side count does. */
  requestRedraw(): void;
  /** The insert factories the canvas builds with: its presets', then its `insertNodeFactories` prop by kind. */
  insertNodeFactories(): InsertNodeFactories | undefined;
}

/** What the canvas reads its presets' `build` context from. */
export interface PresetBuildSource {
  scene: unknown;
  adapter: unknown;
  poseDescriptor: unknown;
  picking: {
    pickEveryIn: CanvasPickers['everyIn'];
    pickBestIn: CanvasPickers['bestIn'];
    between: CanvasPickers['between'];
    boundsIn: (id: string, viewId?: string | null) => Bounds | null;
    reachable: (id: string) => boolean;
    alphaOf: ((id: string) => number) | undefined;
    lodFor: CanvasPickers['lodFor'];
    enteredGroup: EnteredGroupApi;
  };
  selection: SelectionApi;
  insertNodeFactories: InsertNodeFactories | undefined;
  selectTool: unknown;
  toolOptions: SceneCanvasToolOptions | undefined;
  /** The surface's handle, which a redraw is asked of. */
  canvasApiRef: RefObject<{ requestRedraw(): void } | null>;
}

type ContextValues = {
  source: PresetBuildSource;
  enabled: Pick<EnabledPresets, 'presets' | 'builds' | 'buildOwners' | 'refines'>;
};

function presetContext(toolOptions: SceneCanvasToolOptions, read: () => ContextValues): PresetBuildContext {
  return {
    scene: () => read().source.scene as ReturnType<PresetBuildContext['scene']>,
    adapter: () => read().source.adapter as ReturnType<PresetBuildContext['adapter']>,
    poseDescriptor: () => read().source.poseDescriptor as ReturnType<PresetBuildContext['poseDescriptor']>,
    toolOptions,
    selection: () => read().source.selection,
    selectTool: () => (read().source.selectTool ?? {}) as ReturnType<PresetBuildContext['selectTool']>,
    resizeBehaviors: () => presetResizeBehaviors(read().enabled),
    requestRedraw: () => { read().source.canvasApiRef.current?.requestRedraw(); },
    insertNodeFactories: () => read().source.insertNodeFactories,
    pick: {
      everyIn: (world, viewId) => read().source.picking.pickEveryIn(world, viewId),
      bestIn: (world, viewId) => read().source.picking.pickBestIn(world, viewId),
      between: (from, to, viewId) => read().source.picking.between(from, to, viewId),
      boundsOf: (id, viewId) => read().source.picking.boundsIn(id, viewId),
      reachable: (id) => read().source.picking.reachable(id),
      alphaOf: () => read().source.picking.alphaOf,
      lodFor: (view) => read().source.picking.lodFor(view),
      targetOf: (id) => {
        const { scene, picking } = read().source;
        const sc = scene as Scene<unknown, string, unknown>;
        const tree = { getParent: (n: string) => sc.get(asNodeId(n))?.parent ?? null, getNode: (n: string) => sc.get(asNodeId(n)) };
        return pressTarget(tree, id, picking.enteredGroup.get());
      },
    },
  };
}

/** Once the render or synchronous build ends, any retained getters read the live canvas. */
function scopedPresetContext(toolOptions: SceneCanvasToolOptions, values: ContextValues, live: () => ContextValues) {
  let active: ContextValues | null = values;
  return {
    ctx: presetContext(toolOptions, () => active ?? live()),
    release: () => { active = null; },
  };
}


type Build = NonNullable<FeaturePreset['build']>;
type BuiltPreset = readonly [Build, PresetBuild];

function presetBuildCache() {
  const held = new WeakMap<Build, PresetBuild>();
  return {
    get: (build: Build) => held.get(build),
    commit(entries: readonly BuiltPreset[]) {
      for (const [build, output] of entries) held.set(build, output);
    },
  };
}

/** What every enabled preset's `build` makes on this canvas: the tools offered by id, a refining preset's winning
 *  an id two offer, and the contributions in preset order. A preset's own tools are weighed with the offered ones,
 *  so `tools` holds the winner of each id either gives. The context is stable while the tool options are. */
export function usePresetBuilds(
  enabled: Pick<EnabledPresets, 'presets' | 'builds' | 'buildOwners' | 'refines'>,
  source: PresetBuildSource,
): { tools: Readonly<Record<string, Tool>>; contributions: readonly SurfaceContribution[]; ctx: PresetBuildContext } {
  const values = { source, enabled };
  const live = useLatest(values);
  const options = useStableToolOptions(source.toolOptions);
  const { toolOptions, made } = useMemo(() => ({ toolOptions: options, made: presetBuildCache() }), [options]);
  const component = scopedPresetContext(toolOptions, values, () => live.current);
  useInsertionEffect(component.release);
  const { presets, builds, buildOwners, refines } = enabled;
  // Source values are sampled only when a preset build needs to run.
  const built = useMemo(() => {
    const pending: BuiltPreset[] = [];
    const offered: { preset: string; values: Readonly<Record<string, Tool>> | undefined }[] = [];
    const contributions: SurfaceContribution[] = [];
    builds.forEach((build, i) => {
      const owners = buildOwners[i]!;
      let out = made.get(build);
      if (!out) {
        const current = scopedPresetContext(toolOptions, values, () => live.current);
        try {
          out = build.call(owners[0], current.ctx);
          pending.push([build, out]);
        } finally {
          current.release();
        }
      }
      for (const owner of owners) offered.push({ preset: owner.id, values: out.tools });
      contributions.push(...(out.contributions ?? []));
    });
    return { tools: mergeByKey([...offered, ...presetOwnToolPools(presets)], refines, 'tool'), contributions, pending };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presets, builds, buildOwners, refines, made, toolOptions, live]);
  useInsertionEffect(() => {
    made.commit(built.pending);
  }, [built, made]);
  return { tools: built.tools, contributions: built.contributions, ctx: component.ctx };
}

/** `options`, kept while every entry's fields are the same values: an inline `toolOptions={{ lasso: { mode } }}`
 *  or `toolOptions={{ insert: { behaviors: [snap] } }}` does not rebuild the tools. An array or plain object is
 *  compared by what it holds, anything else by identity. */
function useStableToolOptions(options: SceneCanvasToolOptions | undefined): SceneCanvasToolOptions {
  const key = contentKeyOf(options ?? {}, new Set());
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => options ?? {}, [key]);
}

/** A key equal for two values holding the same things: arrays and plain objects by their contents, anything
 *  else, and a value reached again inside itself, by identity. */
function contentKeyOf(v: unknown, open: Set<object>): string {
  if (typeof v === 'string') return `s${JSON.stringify(v)}`;
  if (typeof v !== 'object' || v === null || open.has(v)) return identityKeyOf(v);
  const proto: unknown = Object.getPrototypeOf(v);
  if (!Array.isArray(v) && proto !== Object.prototype && proto !== null) return identityKeyOf(v);
  open.add(v);
  const key = Array.isArray(v)
    ? `[${v.map((x) => contentKeyOf(x, open)).join(',')}]`
    : `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${contentKeyOf((v as Record<string, unknown>)[k], open)}`).join(',')}}`;
  open.delete(v);
  return key;
}
