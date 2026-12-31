import { useMemo } from 'react';
import {
  SceneCanvas, VIEW_TOOLS, WeaselProvider, createModeDecorationLayer, createWorkspaceTintLayer, useScene,
} from '@weasel-js/core';
import { createModeMachineShortcuts, toolSet } from '@weasel-js/routing';
import { useLatest } from '@weasel-js/react';
import { SELECT_TOOLS, useSelection } from '@weasel-js/editing';
import * as presets from '@weasel-js/editing/presets';
import { createModeDecorations, createScopingDim } from '@weasel-js/modes';
import { useModeId, useModeMachine } from '@weasel-js/modes/react';
import { DRAW_TOOLS, PATH_EDIT_TOOLS, createMachinePathEditHost, usePenTool, usePencilTool } from '@weasel-js/path-tools';
import { icons as pathToolsIcons } from '@weasel-js/path-tools/icons';
import * as pathTools from '@weasel-js/path-tools/presets';
import { Bar } from '@weasel-js/ui/components/Bar';
import { ToolPalette } from '@weasel-js/ui/components/ToolPalette';
import { kitIcons } from '@weasel-js/ui-canvas/kit-icons';
import { ActionButton } from '../16-tools/ActionButton';
import { connectPreset } from './connect';
import { INITIAL, isConnector, type PathData } from './document';
import { HistoryPanel } from './HistoryPanel';
import { icon } from '../../icons.gen';
import { ModeReadout } from './ModeReadout';
import { CONNECT, CONNECTOR_TOOL_ID, MODES, entryTargetFor } from './modeDefs';
import { portCommands } from './ports';
import { createScope } from './scope';
import './Modes.css';

/** The canvas's size in CSS pixels. The view opens at 100% on the world's origin, so a world unit is a pixel. */
export const CANVAS = { width: 560, height: 320 };

/** The glyphs the palette draws: the kit's tables, and path-tools' own. The modes package draws none. */
const ICONS = [...kitIcons, pathToolsIcons];

/** What the canvas does: Chapter 24's presets, the resize and rotate handles that chapter left out, and
 *  connecting. Which of them is live at a moment is the active mode's to say. */
const FEATURES = [
  presets.view, presets.pick, presets.move, presets.transform, presets.edit, pathTools.paths, connectPreset,
];

/** The palette's tools, in order. It shows every one in every mode, and the mode says which can be picked. */
const PALETTE = toolSet<string>('modes', [
  SELECT_TOOLS, PATH_EDIT_TOOLS, DRAW_TOOLS, toolSet('connect', [CONNECTOR_TOOL_ID]), VIEW_TOOLS,
]);

/** A provider above the app, so the palette and the buttons beside the canvas reach its tools and its actions. */
export function Modes() {
  return <WeaselProvider icons={ICONS}><ModesEditor /></WeaselProvider>;
}

function ModesEditor() {
  const scene = useScene<PathData, 'default'>({ systemLayers: [{ id: 'default' }], initial: INITIAL });
  const selection = useSelection({ scene, mode: 'multiple' });
  const pen = usePenTool();
  const pencil = usePencilTool();

  // --8<-- [start:mode-machine]
  // The machine holds the mode and records it: each mode's edits go to a journal on the scene's history, which
  // lands as one entry when the mode is left and is thrown away when it is canceled.
  const machine = useModeMachine(scene, { modes: MODES });
  const { registry } = machine;
  // Re-renders the app when the mode changes, so the buttons and the status strip follow it.
  const mode = registry.byId(useModeId(machine));
  // Path edit, kept by the machine: the open path is the path-edit mode's target.
  const pathEdit = useMemo(() => createMachinePathEditHost(machine), [machine]);
  // --8<-- [end:mode-machine]

  // --8<-- [start:mode-keys]
  // The modes' own keys and the actions behind them: `mode.connect.entry`, `mode.connect.commit`, and the rest.
  const selected = useLatest(selection);
  const keys = useMemo(() => [createModeMachineShortcuts(machine, {
    target: (id) => entryTargetFor(id, selected.current.get().flatMap((node) => scene.get(node) ?? [])),
  })], [machine, scene, selected]);
  // --8<-- [end:mode-keys]

  // --8<-- [start:scoping]
  // What a scoping mode dims and takes out of the pointer's reach: every node the app's reader leaves out.
  const scoping = useMemo(
    () => createScopingDim({ registry, getTargetIds: createScope(machine, scene) }),
    [registry, machine, scene],
  );
  const redrawOn = useMemo(() => [scoping], [scoping]);

  // Connect mode's decoration: the ports, drawn above the scene for as long as the mode is on.
  const decorationLayer = useMemo(() => {
    const decorations = createModeDecorations({ registry });
    decorations.register(CONNECT.id, () => portCommands(scene));
    return createModeDecorationLayer(decorations);
  }, [registry, scene]);
  // The active mode's tint over the workspace.
  const tintLayer = useMemo(() => createWorkspaceTintLayer({ registry }), [registry]);
  // --8<-- [end:scoping]

  const connectors = scene.renderOrderNodes().filter(isConnector).length;
  // --8<-- [start:mode-bar]
  return (
    <div className="modes">
      {/* The kit registers an action for each key a mode declares, so a button names one as it names any other. Those
          actions have no glyph of their own, so each button passes one; its label names it in the tooltip. */}
      <Bar label="Modes" wrap>
        <Bar.Group>
          <ActionButton id="mode.path-edit.entry" icon={icon('ui:enter')} />
          <ActionButton id="mode.path-edit.exit" icon={icon('ui:leave')} />
        </Bar.Group>
        <Bar.Group>
          <ActionButton id="mode.connect.entry" icon={icon('ui:enter')} />
          <ActionButton id="mode.connect.commit" icon={icon('ui:check')} />
          <ActionButton id="mode.connect.cancel" icon={icon('ui:close')} />
        </Bar.Group>
        <Bar.Group>
          <ActionButton id="undo" />
          <ActionButton id="redo" />
        </Bar.Group>
      </Bar>
      {/* Handed the registry, the palette grays out each tool whose tags the active mode does not allow. */}
      <ToolPalette include={PALETTE} orientation="horizontal" modeRegistry={registry} />
      <SceneCanvas
        className="modes-workspace"
        width={CANVAS.width}
        height={CANVAS.height}
        scene={scene}
        selection={selection}
        features={FEATURES}
        tools={{ pen, pencil }}
        modes={registry}
        pathEdit={pathEdit}
        ambient={keys}
        alphaFor={scoping.alphaFor}
        isPointerInteractive={scoping.isPointerInteractive}
        redrawOn={redrawOn}
        decorationLayer={decorationLayer}
        layers={{ modeTint: { layer: tintLayer, before: 'scene' } }}
        claimKeys
      />
      <ModeReadout mode={mode} connectors={connectors} />
      <HistoryPanel scene={scene} />
    </div>
  );
  // --8<-- [end:mode-bar]
}
