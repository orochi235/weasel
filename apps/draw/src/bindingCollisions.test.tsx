/**
 * Every key and gesture WeaselDraw binds, mounted on one canvas the way the
 * workspace mounts them, with no two actions on one input in one scope. The
 * canvas runs the kit's dev route-conflict check on mount; a conflict it warns
 * about fails here.
 */
import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { type Contribution, SceneCanvas, createScene, createModeTriggersContribution } from '@weasel-js/core';
import { useCommand } from '@weasel-js/routing/react';
import { createMeasurements, createMeasurementsContribution, useMeasureTool } from '@weasel-js/measure';
import { DEFAULT_MODES } from '@weasel-js/modes';
import { useHudContribution } from '@weasel-js/hud/react';
import { usePathToolsTools } from '@weasel-js/path-tools';
import { EDITOR_ACTIONS, EDITOR_PREFS_KEY, useNewCommand, useOpenCommand, usePageCommands, useSaveCommand } from '@weasel-js/editor';
import { createSpacingHintsPreset } from '@weasel-js/guides';
import type { DocPages } from '@weasel-js/editor';
import { useShortcutSheetCommand } from '@weasel-js/ui/components/ShortcutSheet';
import { useMemo } from 'react';
import { appCommandsContribution, type AppCommands } from './appCommands';
import type { RecordingSession } from '@weasel-js/replay';
import { createRecordingContribution } from '@weasel-js/replay/canvas';
import { RECORD_KEY } from './recording/useRecording';
import { DRAW_TUNE } from './constraintKeys';
import { DRAW_FEATURES } from './drawFeatures';
import { FILE_ACTIONS } from './fileCommands';
import { createModeMachine } from '@weasel-js/modes';
import { createMachinePathEditHost } from '@weasel-js/path-tools';
import { BETWEEN_GESTURES } from '@weasel-js/routing';
import { modalityShortcuts } from './modality/shortcuts';
import {
  createActivePaintsContribution, PATHFINDER_KEYMAP, KIT_TOOLS, useEyedropperTool, useOpacityScrubTool, type ActivePaints,
} from '@weasel-js/editing';

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as {
    getContext: (...args: unknown[]) => unknown;
    setPointerCapture: (...args: unknown[]) => void;
    releasePointerCapture: (...args: unknown[]) => void;
  };
  proto.getContext = vi.fn(() => null);
  proto.setPointerCapture = vi.fn();
  proto.releasePointerCapture = vi.fn();
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const noop = (): void => {};
const history = {
  beginJournal: () => ({ applyBatch: noop, commit: noop, cancel: noop, suspend: noop }),
  resumeJournal: noop,
  entries: () => ({ undo: [], redo: [] }),
};

/** The commands draw registers through `useCommand` beside the canvas: the file and page commands, Preferences, and
 *  the shortcut sheet. */
function Commands() {
  useNewCommand(FILE_ACTIONS.new, 'New', noop);
  useOpenCommand(FILE_ACTIONS.open, 'Open', noop);
  useSaveCommand(FILE_ACTIONS.save, 'Save', noop);
  const pages = useMemo(() => ({ step: noop, add: noop, remove: noop, removable: () => true, shown: null }) as unknown as DocPages, []);
  usePageCommands(pages);
  // `<EditorShell>`'s Preferences, which it registers with this key.
  useCommand(EDITOR_ACTIONS.preferences, 'Preferences', noop, { keys: EDITOR_PREFS_KEY });
  // `<EditorShell>`'s shortcut sheet, with its default key.
  useShortcutSheetCommand(noop);
  return null;
}

function Draw({ planted = [] }: { planted?: readonly Contribution[] }) {
  const scene = useMemo(() => createScene({ systemLayers: [{ id: 'main' }] }), []);
  const machine = useMemo(() => createModeMachine({ modes: DEFAULT_MODES, history: history as never }), []);
  const measurements = useMemo(() => createMeasurements({ layer: 'notes' }), []);
  const hud = useHudContribution();
  const pathToolsTools = usePathToolsTools();
  const measureTool = useMeasureTool({ measurements });
  const eyedropperTool = useEyedropperTool({ onPick: noop });
  const { tool: opacityScrubTool } = useOpacityScrubTool({ scene: scene as never, selection: { current: [] } });
  const ambient = useMemo(() => [
    hud,
    modalityShortcuts(machine, { pathToEdit: () => null, selection: () => [] }),
    createModeTriggersContribution(machine.registry, { enter: noop }),
    createActivePaintsContribution(() => ({}) as ActivePaints, () => () => {}),
    appCommandsContribution(() => ({}) as AppCommands),
    ...PATHFINDER_KEYMAP,
    createRecordingContribution({ attach: () => noop, recordKey: RECORD_KEY } as unknown as RecordingSession),
    createMeasurementsContribution(scene as never, measurements),
    ...planted,
  ], [hud, machine, scene, measurements, planted]);
  const pathEdit = useMemo(() => createMachinePathEditHost(machine), [machine]);
  return (
    <SceneCanvas features={[...DRAW_FEATURES, createSpacingHintsPreset()]} scene={scene as never} layers={{}}
      width={64} height={64} ambient={ambient} modes={machine.registry} pathEdit={pathEdit}
      defaultTools={[KIT_TOOLS]} tune={DRAW_TUNE} viewport={{ touchZoom: true }}
      tools={{ ...pathToolsTools, measure: measureTool, opacityScrub: opacityScrubTool, eyedropper: eyedropperTool }}>
      <Commands />
    </SceneCanvas>
  );
}

function conflictsOf(planted?: readonly Contribution[]): string[] {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  render(<Draw {...(planted ? { planted } : {})} />);
  return warn.mock.calls.map((args) => String(args[0])).filter((m) => m.includes('route conflict'));
}

const PLANTED: readonly Contribution[] = [{
  id: 'planted',
  eligibility: { always: true },
  actions: [{ id: 'planted.x', label: 'Planted', invoker: { timing: 'immediate', run: noop } }],
  bindings: [{ spec: { kind: 'key', key: 'x', phase: BETWEEN_GESTURES }, actionId: 'planted.x', opts: { id: 'planted.x.key' } }],
}];

describe("WeaselDraw's bindings", () => {
  it('reports a planted collision with the color keys', () => {
    expect(conflictsOf(PLANTED)).toEqual([expect.stringContaining('color.swap')]);
  });

  it('put no two actions on one input in one scope', () => {
    expect(conflictsOf()).toEqual([]);
  });
});
