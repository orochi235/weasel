import { asNodeId, type Contribution, type SurfaceContribution, type ToolsApi, useLatest, type View } from '@weasel-js/core';
import { useHudContribution } from '@weasel-js/hud/react';
import { createEmitter } from '@weasel-js/registry';
import { useLayoutEffect, useMemo } from 'react';
import { type AppCommands, appCommandsContribution } from './appCommands';
import type { GridCommand } from './useGrid';
import type { DrawScene } from './drawDocument';
import { useRecording } from './recording/useRecording';
import { drawToolOptionsNow, holdDrawToolOptions } from './toolOptions';
import { CHROME_ITEMS } from './surfaces/chrome';
import { useChromeCommands } from './surfaces/surfaceState';
import { createActivePaintsContribution, PATHFINDER_KEYMAP, useActivePaints, usePaintSelection } from '@weasel-js/editing';

export interface EditorAmbientArgs {
  scene: DrawScene;
  /** The mode shortcuts and double-click entry, from `useCanvasModes`. */
  modes: readonly Contribution[];
  grid: Pick<AppCommands, GridCommand>;
  rulers: Pick<AppCommands, 'rulersVisible' | 'toggleRulers'>;
  bounds: Pick<AppCommands, 'boundToContent' | 'toggleBoundToContent'>;
  /** The entry sourcing the `chromeRules` dep path edit's overlay toggles write, from `usePathOverlays`. */
  pathOverlays: Contribution;
  /** Live symmetry, from `useSymmetry`: its canvas entry and its toggle. */
  symmetry: {
    contribution: SurfaceContribution;
    commands: Pick<AppCommands, 'symmetryOn' | 'toggleSymmetry'>;
  };
  view: View;
  setView: (view: View) => void;
  /** The canvas's tools, once it has built them; a recording begins under the active one. */
  tools: ToolsApi | null;
  /** Leave the open mode, as a recording's baseline does before it loads a drawing. */
  leaveMode: () => void;
  openPalette: () => void;
}

/** Everything draw binds on the canvas whatever tool is active: the HUD, the mode keys, the
 *  color keys, the app's own commands, the path-edit overlays' preferences, the Pathfinder keymap, the input
 *  recorder, and live symmetry. */
export function useEditorAmbient(args: EditorAmbientArgs): readonly SurfaceContribution[] {
  const { scene, modes, view, setView } = args;
  const hudTool = useHudContribution();

  const colorsRef = useLatest(useActivePaints());
  const paintRef = useLatest(usePaintSelection(scene));
  const colorKeys = useMemo(() => createActivePaintsContribution(() => colorsRef.current, () => paintRef.current), [colorsRef, paintRef]);

  const chrome = useChromeCommands();
  const appCommands: AppCommands = {
    ...args.grid,
    ...args.rulers,
    ...args.bounds,
    ...args.symmetry.commands,
    ...chrome,
    openPalette: args.openPalette,
  };
  const appCommandsRef = useLatest(appCommands);
  const commandsChanged = useMemo(() => createEmitter(), []);
  const appKeys = useMemo(
    () => appCommandsContribution(() => appCommandsRef.current, commandsChanged.subscribe),
    [appCommandsRef, commandsChanged],
  );
  // After the commit, so the dep reads what this render shows.
  const shown = [
    appCommands.gridVisible, appCommands.snapToGrid, appCommands.snapping, appCommands.rulersVisible, appCommands.boundToContent, appCommands.symmetryOn,
    ...CHROME_ITEMS.map(({ id }) => appCommands.chromeHidden(id)),
  ].join();
  useLayoutEffect(() => commandsChanged.emit(), [commandsChanged, shown]);

  const { tools } = args;
  const recordingKeys = useRecording({
    scene,
    view: () => view,
    setView,
    tool: () => tools?.active ?? null,
    setTool: (id) => {
      if (!tools || (id !== null && !tools.has(id))) return false;
      tools.setActive(id);
      return true;
    },
    selection: () => scene.getSelection(),
    select: (ids) => scene.setSelection(ids.map(asNodeId)),
    leaveMode: args.leaveMode,
    toolOptions: () => drawToolOptionsNow(),
    holdToolOptions: (values) => holdDrawToolOptions(values),
  });
  const symmetry = args.symmetry.contribution;
  const { pathOverlays } = args;

  return useMemo(
    () => [hudTool, ...modes, colorKeys, appKeys, pathOverlays, ...PATHFINDER_KEYMAP, recordingKeys, symmetry],
    [hudTool, modes, colorKeys, appKeys, pathOverlays, recordingKeys, symmetry],
  );
}
