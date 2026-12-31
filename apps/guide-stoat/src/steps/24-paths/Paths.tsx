import { useState } from 'react';
import { SceneCanvas, VIEW_TOOLS, WeaselProvider, useScene } from '@weasel-js/core';
import { toolSet } from '@weasel-js/routing';
import { SELECT_TOOLS, useSelection } from '@weasel-js/editing';
import * as presets from '@weasel-js/editing/presets';
import { DRAW_TOOLS, createPathEditHost, usePenTool, usePencilTool } from '@weasel-js/path-tools';
import { icons as pathToolsIcons } from '@weasel-js/path-tools/icons';
import * as pathTools from '@weasel-js/path-tools/presets';
import { ToolPalette } from '@weasel-js/ui/components/ToolPalette';
import { kitIcons } from '@weasel-js/ui-canvas/kit-icons';
import { INITIAL, type PathData } from './document';
import { PathReadout } from './PathReadout';
import './Paths.css';

/** The canvas's size in CSS pixels. The view opens at 100% on the world's origin, so a world unit is a pixel. */
export const CANVAS = { width: 560, height: 320 };

// --8<-- [start:icons]
/** The glyphs the palette draws: the kit's tables, and path-tools' own, which hold its other tools' glyphs. */
const ICONS = [...kitIcons, pathToolsIcons];

/** What the canvas does: pan and zoom, select, move, the editing keys, and path-tools' core, which is path edit,
 *  its keys, and the path commands. It takes no resize or rotate handles: on a canvas with no modes they would
 *  stay up over an open path's anchors. */
const FEATURES = [presets.view, presets.pick, presets.move, presets.edit, pathTools.paths];

/** The palette's tools, from each package's own set: the kit's palette lays its groups out in the order of the
 *  sets. A set may name a tool this canvas does not mount, as `DRAW_TOOLS` names a third drawing tool; the palette
 *  draws the ones it finds. */
const PALETTE = toolSet<string>('paths', [SELECT_TOOLS, DRAW_TOOLS, VIEW_TOOLS]);
// --8<-- [end:icons]

/** A provider above the app, so the palette beside the canvas reaches the canvas's tools, and draws their glyphs. */
export function Paths() {
  return <WeaselProvider icons={ICONS}><PathsEditor /></WeaselProvider>;
}

// --8<-- [start:paths-editor]
function PathsEditor() {
  const scene = useScene<PathData, 'default'>({ systemLayers: [{ id: 'default' }], initial: INITIAL });
  const selection = useSelection({ scene, mode: 'multiple' });
  // The drawing tools are hooks. Each returns a tool, which the canvas mounts beside the ones its presets bring.
  const pen = usePenTool();
  const pencil = usePencilTool();
  // Which path is open for path edit and which of its anchors are selected. The canvas would keep these itself;
  // handed a host, it keeps them there, where the readout can read them.
  const [pathEdit] = useState(() => createPathEditHost());
  return (
    <div className="paths">
      <ToolPalette include={PALETTE} orientation="horizontal" />
      {/* The example's only canvas, so it takes the keys on mount: P is the pen before the first press. */}
      <SceneCanvas
        className="paths-workspace"
        width={CANVAS.width}
        height={CANVAS.height}
        scene={scene}
        selection={selection}
        features={FEATURES}
        tools={{ pen, pencil }}
        pathEdit={pathEdit}
        claimKeys
      />
      <PathReadout scene={scene} selection={selection} pathEdit={pathEdit} />
    </div>
  );
}
// --8<-- [end:paths-editor]
