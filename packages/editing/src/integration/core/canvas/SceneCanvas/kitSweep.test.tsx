/**
 * The binding sweep reaches every maker the swept modules export: a tool,
 * contribution or preset made only by calling a function escapes the binding-id,
 * phase and collision checks unless the sweep calls it, so a maker it does not
 * call names here the swept one that makes the same thing.
 */
import { describe, it, expect } from 'vitest';
import type { Action } from '@weasel-js/routing';
import type { FeaturePreset } from '@weasel-js/core';
import { SWEPT_MODULES, Sweep, sweepKit } from './kitSweep.fixture';

const MAKER = /^(use\w*(Tool|Tools|Contribution)|create\w*(Tool|Contribution|Preset))$/;

/** A maker the sweep does not call, with the swept maker that makes what it makes, or why it makes no binding. */
const COVERED: Record<string, string> = {
  createRectTool: 'useRectTool, and editing/presets shapeToolsOffered.build',
  createEllipseTool: 'useEllipseTool, and editing/presets shapeToolsOffered.build',
  createLineTool: 'useLineTool, and editing/presets shapeToolsOffered.build',
  createPolygonTool: 'usePolygonTool, and editing/presets shapeToolsOffered.build',
  createStarTool: 'useStarTool, and editing/presets shapeToolsOffered.build',
  createLassoTool: 'useLassoTool, and editing/presets selectToolsOffered.build',
  createSelectTool: 'useSelectTool',
  createPickerSelectTool: 'usePickerSelectTool, and editing/presets selectToolsOffered.build',
  createGroupEntryContribution: 'useGroupEntryContribution, and editing/presets select.build',
  createKeymapContribution: 'editing.PATHFINDER_KEYMAP, a value the sweep reads',
  createNodeKindPreset: 'makes no binding: it hands on the spec it is given',
  useTools: 'makes no tool: it gathers the tools it is handed',
  useMeasureTool: 'useMeasureTools',
  useOrbitTool: 'useKernel3dTools',
  useBoneTool: 'useRigTools',
  useWeightTool: 'useRigTools',
  useTextTool: 'useTextToolsTools',
  useStickyTool: 'useTextToolsTools',
  createTextTool: 'useTextTool, through useTextToolsTools',
  createStickyTool: 'useStickyTool, through useTextToolsTools',
  usePathEditTools: 'usePathToolsTools',
  useConnectorTool: 'useDiagramTools',
  useStencilTool: 'useDiagramTools',
  useSequenceTools: 'useDiagramTools',
  ...Object.fromEntries([
    'useGirthTool', 'useSnipTool', 'useReachTool', 'useKneadTool', 'usePlaneWarpTool', 'useClothWarpTool', 'usePinWarpTool',
    'useSpiroTool', 'useShapeBuilderTool', 'usePenTool', 'usePencilTool', 'useSliceTool', 'useSandTool', 'useTugTool',
  ].map((name) => [name, 'usePathToolsTools'])),
};

const isPreset = (v: unknown): v is FeaturePreset =>
  typeof v === 'object' && v !== null && typeof (v as { id?: unknown }).id === 'string';

describe('the kit binding sweep', () => {
  const s = sweepKit();

  it('calls every maker the swept modules export, or names the swept one covering it', () => {
    const missed: string[] = [];
    for (const [mod, name] of SWEPT_MODULES) {
      for (const [key, v] of Object.entries(mod)) {
        if (typeof v !== 'function' || !MAKER.test(key)) continue;
        if (!s.made.has(v) && !Object.hasOwn(COVERED, key)) missed.push(`${name}.${key}`);
      }
    }
    expect(missed).toEqual([]);
  });

  it('runs the build of every exported preset that has one', () => {
    const unbuilt: string[] = [];
    for (const [mod, name] of SWEPT_MODULES) {
      for (const [key, v] of Object.entries(mod)) {
        if (isPreset(v) && typeof v.build === 'function' && !s.built.has(v)) unbuilt.push(`${name}.${key}`);
      }
    }
    expect(unbuilt).toEqual([]);
  });

  it('reaches what a preset builds, a hook-built bundle\'s tool, and its action', () => {
    expect([...s.found].map((f) => f.id)).toEqual(expect.arrayContaining(['group.enter', 'group.leave.key']));
    const scrub = s.found.filter((f) => f.where.startsWith('kit tools') && f.where.includes(': opacityScrub '));
    expect(scrub.map((f) => f.id)).toEqual(['opacityScrub.wheel.coarse', 'opacityScrub.wheel.fine']);
    expect(s.actions.has(scrub[0]!.binding.actionId)).toBe(true);
  });
});

it('runs the build of a preset with no other roles', () => {
  const preset: FeaturePreset = { id: 'build-only', build: () => ({}) };
  const sweep = new Sweep();
  sweep.module({ preset }, 'test');
  expect(sweep.built.has(preset)).toBe(true);
});

it('sweeps an action private to a preset tool', () => {
  const action: Action = {
    id: 'private.action', label: 'Private action', defaultBinding: { kind: 'key', key: 'q' },
    invoker: { timing: 'immediate', run: () => {} },
  };
  const withToolActions: FeaturePreset = { id: 'tool-actions', includes: [], toolActions: [action] };
  const sweep = new Sweep();
  sweep.module({ withToolActions }, 'test');
  expect(sweep.found).toEqual([expect.objectContaining({ binding: expect.objectContaining({ spec: action.defaultBinding }) })]);
});
