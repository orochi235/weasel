/// <reference types="vite/client" />
/**
 * Every binding the kit ships, gathered in one place: every action, preset and
 * contribution the packages export as a value, what each preset's `build` makes,
 * and the tools and contributions that only a hook or a factory makes. The
 * binding-id and binding-collision tests read it, and `kitSweep.test` holds it to
 * every maker the swept modules export.
 */
import { renderHook } from '@testing-library/react';
import { getOwn } from '@weasel-js/registry';
import { actionBindings, type Action, type Contribution, type GestureBinding } from '@weasel-js/routing';
import * as routing from '@weasel-js/routing';
import * as core from '@weasel-js/core';
import * as pathTools from '@weasel-js/path-tools';
import * as textTools from '@weasel-js/text-tools';
import * as diagram from '@weasel-js/diagram';
import * as diagramEffect from '@weasel-js/diagram/effect';
import * as kernel3d from '@weasel-js/kernel3d';
import * as rig from '@weasel-js/rig';
import * as guides from '@weasel-js/guides';
import * as hud from '@weasel-js/hud';
import * as minimap from '@weasel-js/minimap';
import * as symmetry from '@weasel-js/symmetry';
import * as measure from '@weasel-js/measure';
import { createModeRegistry } from '@weasel-js/modes';
import { createScene } from 'core/scene/scene';
import * as coreTools from 'tools/builtin';
import * as editing from '@weasel-js/editing';
import * as corePresets from '@weasel-js/core/presets';
import * as editingPresets from '@weasel-js/editing/presets';
import * as pathToolsPresets from '@weasel-js/path-tools/presets';
import * as textToolsPresets from '@weasel-js/text-tools/presets';

const builtins = { ...coreTools, ...editing };
import { buildToolActivateBindings, createToolActivateAction } from 'interactions/actions/defaults/toolActivate';
import { createToolResetToDefaultAction } from 'interactions/actions/defaults/toolResetToDefault';

export interface FoundBinding { id: string | undefined; where: string; binding: GestureBinding }

/** A tool or contribution the sweep reached, and where. */
export interface FoundEntry { entry: Contribution<unknown>; where: string }

type Owner = { id: string; bindings?: readonly GestureBinding[]; actions?: readonly Action[] };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isAction = (v: unknown): v is Action => isObject(v) && typeof v.id === 'string' && isObject(v.invoker);
const isOwner = (v: unknown): v is Owner =>
  isObject(v) && typeof v.id === 'string' && (Array.isArray(v.bindings) || Array.isArray(v.actions) || isObject(v.eligibility));
const isPreset = (v: unknown): v is core.FeaturePreset =>
  isObject(v) && typeof v.id === 'string' && !('invoker' in v)
  && !('eligibility' in v) && !('bindings' in v)
  && Object.keys(PRESET_ROLES).some((role) => Object.hasOwn(v, role));

/** What a preset's `build` is handed: inert pickers and getters, which a build reads only once its products run. */
const BUILD_CTX = {
  scene: () => createScene({ systemLayers: [{ id: 'main' }] }),
  adapter: () => ({ getParent: () => null, getNode: () => undefined }),
  poseDescriptor: () => undefined,
  pick: { everyIn: () => [], bestIn: () => null, between: () => [], boundsOf: () => null, reachable: () => true, targetOf: (id: string) => id },
  toolOptions: {},
  selection: () => ({ get: () => [] }),
  selectTool: () => ({}),
  resizeBehaviors: () => [],
  requestRedraw: () => {},
  insertNodeFactories: () => undefined,
} as unknown as Parameters<NonNullable<core.FeaturePreset['build']>>[0];

function firstPerId(found: readonly FoundEntry[]): Contribution<unknown>[] {
  const byId = new Map<string, Contribution<unknown>>();
  for (const { entry } of found) if (!byId.has(entry.id)) byId.set(entry.id, entry);
  return [...byId.values()];
}

export class Sweep {
  readonly found: FoundBinding[] = [];
  /** Every action reached, first one per id. */
  readonly actions = new Map<string, { action: Action; where: string }>();
  readonly entries: FoundEntry[] = [];
  /** Every maker the sweep called, and every preset whose `build` it ran. */
  readonly made = new Set<unknown>();
  readonly built = new Set<core.FeaturePreset>();
  private readonly seen = new Set<unknown>();

  /** Calls maker `fn`, noting it as swept. */
  make<A extends unknown[], R>(fn: (...args: A) => R, ...args: A): R {
    this.made.add(fn);
    return fn(...args);
  }

  value(v: unknown, where: string): void {
    if (this.seen.has(v)) return;
    if (Array.isArray(v)) { v.forEach((x, i) => this.value(x, `${where}[${i}]`)); return; }
    if (isAction(v)) this.action(v, where);
    else if (isPreset(v)) this.preset(v, where);
    else if (isOwner(v)) this.owner(v, where);
    else if (isObject(v)) {
      // A factory's bundle: `{ layer, contribution }` and the like.
      for (const key of ['contribution', 'contributions', 'ambient', 'tool', 'tools']) {
        if (Object.hasOwn(v, key)) this.value(getOwn(v, key), `${where}.${key}`);
      }
    }
  }

  action(a: Action, where: string): void {
    if (this.seen.has(a)) return;
    this.seen.add(a);
    if (!this.actions.has(a.id)) this.actions.set(a.id, { action: a, where });
    actionBindings(a).forEach((b, i) => this.found.push({ id: b.opts?.id, where: `${where}: action ${a.id} [${i}]`, binding: b }));
  }

  owner(o: Owner, where: string): void {
    if (this.seen.has(o)) return;
    this.seen.add(o);
    if (isObject((o as { eligibility?: unknown }).eligibility)) this.entries.push({ entry: o as Contribution<unknown>, where });
    (o.bindings ?? []).forEach((b, i) => this.found.push({ id: b.opts?.id, where: `${where}: ${o.id} [${i}]`, binding: b }));
    (o.actions ?? []).forEach((a) => this.action(a, where));
  }

  preset(p: core.FeaturePreset, where: string): void {
    if (this.seen.has(p)) return;
    this.seen.add(p);
    const at = `${where}: preset ${p.id}`;
    for (const visit of Object.values(PRESET_ROLES)) visit?.(this, p, at);
  }

  module(mod: Record<string, unknown>, name: string): void {
    for (const [key, v] of Object.entries(mod)) this.value(v, `${name}.${key}`);
  }

  hook<T>(fn: () => T, where: string): void {
    const { result } = renderHook(fn);
    this.value(Object.values(result.current as object).length && !isOwner(result.current)
      ? Object.values(result.current as object)
      : result.current, where);
  }

  /** The tools reached, entries that take the active slot, first one per id. */
  tools(): Contribution<unknown>[] {
    return firstPerId(this.entries.filter((e) => e.entry.eligibility?.focus));
  }

  /** The always-on entries reached, first one per id: one id built twice is one entry built two ways. */
  ambient(): Contribution<unknown>[] {
    return firstPerId(this.entries.filter((e) => !e.entry.eligibility?.focus));
  }
}

type PresetVisitor = (sweep: Sweep, preset: core.FeaturePreset, at: string) => void;

const PRESET_ROLES = {
  actions: (s, p, at) => p.actions?.forEach((action) => s.action(action, at)),
  toolActions: (s, p, at) => p.toolActions?.forEach((action) => s.action(action, at)),
  ambient: (s, p, at) => {
    if (!p.ambient) return;
    s.owner(p.ambient({}), at);
    s.owner(p.ambient({ move: { label: 'Move' }, rotate: { rotateLabel: 'Rotate' } }), at);
  },
  contributions: (s, p, at) => p.contributions?.forEach((entry) => s.value(entry, at)),
  tools: (s, p, at) => p.tools?.forEach((tool) => s.value(tool, at)),
  includes: (s, p, at) => p.includes?.forEach((inner) => s.preset(inner, at)),
  build: (s, p, at) => {
    if (!p.build) return;
    s.built.add(p);
    const made = p.build(BUILD_CTX);
    Object.entries(made.tools ?? {}).forEach(([key, tool]) => s.value(tool, `${at}.build.tools.${key}`));
    made.contributions?.forEach((entry) => s.value(entry, `${at}.build`));
  },
  moveBehaviors: null,
  resizeBehaviors: null,
  snapSources: null,
  layers: null,
  chrome: null,
  chromeRules: null,
  pathEdit: null,
  routing: null,
  insertNodeFactories: null,
  insertKinds: null,
  shapes: null,
  properties: null,
  components: null,
  contentHandlers: null,
  selection: null,
  selectionChrome: null,
  refines: null,
} satisfies Record<Exclude<keyof core.FeaturePreset, 'id' | 'label'>, PresetVisitor | null>;

/** The built-in tools, which only their hooks make. */
function builtinTools(s: Sweep, scene: never): void {
  s.hook(() => ({
    hand: s.make(builtins.useHandTool, {}),
    select: s.make(builtins.useSelectTool, {} as never, {} as never),
    picker: s.make(builtins.usePickerSelectTool, {} as never, {} as never),
    lasso: s.make(builtins.useLassoTool),
    rect: s.make(builtins.useRectTool),
    ellipse: s.make(builtins.useEllipseTool),
    line: s.make(builtins.useLineTool),
    star: s.make(builtins.useStarTool, {} as never),
    polygon: s.make(builtins.usePolygonTool, {} as never),
    eyedropper: s.make(builtins.useEyedropperTool, {} as never),
    image: s.make(builtins.useImageTool, { src: '' }),
    opacity: s.make(builtins.useOpacityScrubTool, { scene, selection: {} as never }),
    groupEntry: s.make(builtins.useGroupEntryContribution, {} as never),
  }), 'kit tools');
}

/** Core's generated and factory-built bindings. */
function coreFactories(s: Sweep): void {
  s.value(createToolActivateAction(buildToolActivateBindings([
    { toolId: 'rect', keyOpts: { key: 'R' } }, { toolId: 'rect', keyOpts: { key: 'M' } },
    { toolId: 'hand', keyOpts: { key: 'H' } },
  ])), 'tool.activate');
  s.value(createToolResetToDefaultAction(() => null), 'tool.resetToDefault');
  s.value(routing.createToolOffhandAction(routing.buildToolOffhandBindings([{ toolId: 'hand', key: ' ' }])), 'tool.offhand');
  const contributions: [string, () => unknown][] = [
    ['createSelectionMoveContribution', () => s.make(editing.createSelectionMoveContribution, { reparentOnDrop: 'top' })],
    ['createSelectionTransformContribution', () => s.make(editing.createSelectionTransformContribution)],
    ['createSelectionResizeContribution', () => s.make(editing.createSelectionResizeContribution)],
    ['createSelectionRotateContribution', () => s.make(editing.createSelectionRotateContribution)],
    ['createAreaSelectContribution', () => s.make(editing.createAreaSelectContribution)],
    ['createActivePaintsContribution', () => s.make(editing.createActivePaintsContribution, () => ({}) as never, () => ({}) as never)],
    ['createDragPanContribution', () => s.make(core.createDragPanContribution)],
    ['createMiddleDragPanContribution', () => s.make(core.createMiddleDragPanContribution)],
    ['createPresentationContribution', () => s.make(core.createPresentationContribution)],
    ['createLongPressFeedbackContribution', () => s.make(core.createLongPressFeedbackContribution)],
    ['createViewMarkerContribution', () => s.make(core.createViewMarkerContribution)],
  ];
  for (const [name, make] of contributions) s.value(make(), name);
  const modes = createModeRegistry({
    initial: 'object',
    modes: [
      { id: 'object', allows: { except: [] } },
      {
        id: 'edit',
        allows: ['anchors.edit'],
        entry: { trigger: 'double-click-target', targets: ['path'], shortcut: 'O' },
        exit: { shortcut: 'Escape' }, discard: { shortcut: 'Mod+Backspace' },
        commit: { shortcut: 'Enter' }, cancel: { shortcut: 'Mod+.' },
      },
    ] as never,
  });
  const run = (): void => {};
  s.value(s.make(core.createModeTriggersContribution, modes, { enter: run }), 'createModeTriggersContribution');
  s.value(s.make(routing.createModeShortcutsContribution, modes, { enter: run, exit: run, discard: run, commit: run, cancel: run }), 'createModeShortcutsContribution');
}

/** Other packages' tool hooks. */
function packageTools(s: Sweep, scene: never, measurements: ReturnType<typeof measure.createMeasurements>): void {
  s.hook(() => s.make(pathTools.usePathToolsTools), 'path-tools tools');
  s.hook(() => s.make(textTools.useTextToolsTools), 'text-tools tools');
  s.hook(() => s.make(rig.useRigTools, { scene }), 'rig tools');
  s.hook(() => s.make(kernel3d.useKernel3dTools), 'kernel3d tools');
  s.hook(() => s.make(measure.useMeasureTools, { measurements }), 'measure tools');
  s.hook(() => s.make(diagram.useDiagramTools, { connector: {} as never }), 'diagram tools');
}

/** Other packages' factories. */
function packageFactories(s: Sweep, scene: never): void {
  const measurements = measure.createMeasurements({ layer: 'notes' });
  packageTools(s, scene, measurements);
  const made: [string, () => unknown][] = [
    ['guides.createSpacingHintsPreset', () => s.make(guides.createSpacingHintsPreset)],
    ['guides.createGridPreset', () => s.make(guides.createGridPreset, { spacing: 10 } as never)],
    ['guides.createDistanceReadoutContribution', () => s.make(guides.createDistanceReadoutContribution)],
    ['hud.createHudContribution', () => s.make(hud.createHudContribution)],
    ['minimap.createMinimapContribution', () => s.make(minimap.createMinimapContribution, {} as never)],
    ['minimap.createLinkedCursorContribution', () => s.make(minimap.createLinkedCursorContribution)],
    ['symmetry.createSymmetry', () => symmetry.createSymmetry(scene)],
    ['measure.createMeasurementsContribution', () => s.make(measure.createMeasurementsContribution, scene, measurements)],
    ['kernel3d.createCameraRigContribution', () => s.make(kernel3d.createCameraRigContribution, {} as never)],
    ['path-tools.createConstraintsPreset', () => s.make(pathTools.createConstraintsPreset)],
    ['path-tools.createCurvatureCombPreset', () => s.make(pathTools.createCurvatureCombPreset)],
    ['path-tools.createDrapePreset', () => s.make(pathTools.createDrapePreset, () => null)],
    ['path-tools.createFilletPreset', () => s.make(pathTools.createFilletPreset)],
    ['path-tools.createHandleSnapPreset', () => s.make(pathTools.createHandleSnapPreset)],
    ['path-tools.createPathStructurePreset', () => s.make(pathTools.createPathStructurePreset)],
    ['path-tools.createPoisePreset', () => s.make(pathTools.createPoisePreset)],
    ['text-tools.createTextPreset', () => s.make(textTools.createTextPreset)],
    ['text-tools.createTextToolsPreset', () => s.make(textTools.createTextToolsPreset)],
    ['diagram.createDiagramPortsContribution', () => s.make(diagram.createDiagramPortsContribution, { participants: () => [] } as never)],
    ['diagram.createDiagramWaypointsContribution', () => s.make(diagram.createDiagramWaypointsContribution, {} as never)],
    ['diagram.createDiagramLabelsContribution', () => s.make(diagram.createDiagramLabelsContribution, {} as never)],
    ['diagram.createDiagramEdgeEndsContribution', () => s.make(diagram.createDiagramEdgeEndsContribution, {} as never)],
    ['diagram.createDiagramSequenceContribution', () => s.make(diagram.createDiagramSequenceContribution, { scene } as never)],
    ['diagram.createItemDropContribution', () => s.make(diagram.createItemDropContribution, {} as never)],
    ['diagram.createReorderContribution', () => s.make(diagram.createReorderContribution, {} as never)],
    ['diagram.createClusterReorderContribution', () => s.make(diagram.createClusterReorderContribution, () => {})],
    ['diagram.createReorderPreset', () => s.make(diagram.createReorderPreset, {} as never)],
    ['diagram.createClusterReorderPreset', () => s.make(diagram.createClusterReorderPreset, () => {})],
    ['diagram.createDiagramContainersContribution', () => s.make(diagram.createDiagramContainersContribution, {} as never)],
    ['diagram.createDiagramOffPageContribution', () => s.make(diagram.createDiagramOffPageContribution)],
    ['diagram.createConnectorTool', () => s.make(diagram.createConnectorTool, {} as never)],
    ['diagram.createStencilTool', () => s.make(diagram.createStencilTool, { id: 'box', label: 'Box' })],
  ];
  for (const [name, make] of made) s.value(make(), name);
  s.value({ id: 'diagram bindings', bindings: [diagram.editEdgeLabelBinding(), diagram.editContainerTitleBinding()] }, 'diagram');
}

/** The modules the sweep reads every export of. */
export const SWEPT_MODULES: readonly [Record<string, unknown>, string][] = [
  [routing as unknown as Record<string, unknown>, 'routing'],
  [core as unknown as Record<string, unknown>, 'core'],
  [editing as unknown as Record<string, unknown>, 'editing'],
  [corePresets as unknown as Record<string, unknown>, 'core/presets'],
  [editingPresets as unknown as Record<string, unknown>, 'editing/presets'],
  [pathToolsPresets as unknown as Record<string, unknown>, 'path-tools/presets'],
  [textToolsPresets as unknown as Record<string, unknown>, 'text-tools/presets'],
  [pathTools as unknown as Record<string, unknown>, 'path-tools'],
  [textTools as unknown as Record<string, unknown>, 'text-tools'],
  [diagram as unknown as Record<string, unknown>, 'diagram'],
  [diagramEffect as unknown as Record<string, unknown>, 'diagram/effect'],
  [kernel3d as unknown as Record<string, unknown>, 'kernel3d'],
  [rig as unknown as Record<string, unknown>, 'rig'],
  [guides as unknown as Record<string, unknown>, 'guides'],
  [hud as unknown as Record<string, unknown>, 'hud'],
  [minimap as unknown as Record<string, unknown>, 'minimap'],
  [symmetry as unknown as Record<string, unknown>, 'symmetry'],
  [measure as unknown as Record<string, unknown>, 'measure'],
];

export function sweepKit(): Sweep {
  const s = new Sweep();
  const scene = createScene({ systemLayers: [{ id: 'main' }] }) as never;
  for (const [mod, name] of SWEPT_MODULES) s.module(mod, name);
  builtinTools(s, scene);
  coreFactories(s);
  packageFactories(s, scene);
  return s;
}
