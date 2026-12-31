import { useMemo, useRef, useState } from 'react';
import { SceneCanvas, WeaselProvider, type CanvasSize, type FeaturePreset } from '@weasel-js/core';
import { toolSet, type SelectionApi } from '@weasel-js/routing';
import { useDepSource } from '@weasel-js/routing/react';
import { useLatest } from '@weasel-js/react';
import { SELECT_TOOLS, useSelection } from '@weasel-js/editing';
import * as presets from '@weasel-js/editing/presets';
import {
  KERNEL3D_TOOLS, createAreaSelect3dDep, createAxisMove, createCameraDep, createCameraRigContribution, createPickNearest,
  createPoseDescriptor, useOrbitTool, type Pick3dOptions, type Viewport3d, type World3d,
} from '@weasel-js/kernel3d';
import { icons as kernel3dIcons } from '@weasel-js/kernel3d/icons';
import { ThemeProvider } from '@weasel-js/theme/react';
import { Bar } from '@weasel-js/ui/components/Bar';
import { ResizeHandle } from '@weasel-js/ui/components/ResizeHandle';
import { ToolPalette } from '@weasel-js/ui/components/ToolPalette';
import { ActionButton } from '../31-themes/ActionButton';
import { ICONS } from '../36-large/icons';
import { stoatTheme } from '../31-themes/theme';
import { Readout } from './Readout';
import { createRoomLayer } from './renderer';
import { HOME, LIMITS, createRoom, type RoomData, type RoomLayer } from './roomScene';
import './Room.css';

/** Stoat's glyphs and kernel3d's, which the orbit tool's button draws. A constant, since the registry is rebuilt when
 *  it is handed a new list. */
const ROOM_ICONS = [...ICONS, kernel3dIcons];
/** The kit's selection and move, and its outline around what is selected. */
const FEATURES: FeaturePreset[] = [presets.pick, presets.move];
/** The palette's tools, in order: the kit's select tool, then kernel3d's orbit tool. */
const ROOM_TOOLS = toolSet<string>('room', [SELECT_TOOLS, KERNEL3D_TOOLS]);
/** The canvas's height before its seam is dragged, and how far the seam may go, in CSS pixels. Its width is the
 *  example's. */
const CANVAS = { value: 340, min: 200, max: 420 };

type RoomWorld = World3d<RoomData, RoomLayer>;

/** The floor takes no press, but it is opaque: a click on it stops there, rather than picking a box sunk below it. */
const PICK: Pick3dOptions<RoomData, RoomLayer> = { blocks: (node) => node.data.role === 'floor' };

/** Stoat's theme, followed in the system's color mode, and the kit's providers with the glyphs, above the app. */
export function Room() {
  return (
    <ThemeProvider theme={stoatTheme} selection={{ mode: 'auto' }} className="room">
      <WeaselProvider icons={ROOM_ICONS}><RoomApp /></WeaselProvider>
    </ThemeProvider>
  );
}

// --8<-- [start:marquee3d]
/** The marquee, cast through the camera. Inside the canvas, a dep source covers the select tool's own. */
function Marquee3d({ world, selection }: { world: RoomWorld; selection: SelectionApi }) {
  useDepSource('areaSelect', () => createAreaSelect3dDep(world, selection));
  return null;
}
// --8<-- [end:marquee3d]

function RoomApp() {
  // The room, made new on each visit: the example keeps no session.
  const [scene] = useState(createRoom);
  const selection = useSelection({ scene, mode: 'multiple' });
  // --8<-- [start:camera-world]
  // The camera is the app's state. Every dep reads it through the world, so each casts its rays from the camera the
  // reader sees.
  const [camera, setCamera] = useState(HOME);
  const cameraRef = useLatest(camera);
  const size = useRef<CanvasSize>({ width: 1, height: 1 });
  const world = useMemo<RoomWorld>(() => ({
    scene,
    viewport: (): Viewport3d => ({ camera: cameraRef.current, ...size.current }),
  }), [scene, cameraRef]);
  // --8<-- [end:camera-world]

  // --8<-- [start:pose-descriptor]
  // The deps that turn a screen point into a ray, and the camera rig: the `camera3d` dep, the wheel's dolly, and a
  // double click home.
  const poseDescriptor = useMemo(() => createPoseDescriptor(world), [world]);
  const geometry = useMemo(() => ({ pickEvery: createPickNearest(world, PICK) }), [world]);
  const rig = useMemo(() => createCameraRigContribution(createCameraDep(world, {
    set: setCamera, limits: () => LIMITS, home: () => HOME,
  })), [world]);
  // The orbit tool beside the select tool. kernel3d answers no lasso, so the one the select preset brings is left out.
  const orbit = useOrbitTool();
  const tools = useMemo(() => ({ orbit, lasso: false }), [orbit]);
  // --8<-- [end:pose-descriptor]
  // --8<-- [start:axis-move]
  // The axis move: an arrow out of the selection's middle for each world axis, dragging it along that axis. Its entry
  // joins the camera rig's, and its layer, over the renderer below, draws the arrows and takes a press on one.
  const axisMove = useMemo(() => createAxisMove(world, { selection }), [world, selection]);
  const ambient = useMemo(() => [rig, axisMove.contribution], [rig, axisMove]);
  // --8<-- [end:axis-move]
  // The renderer, in the scene's place, drawn again whenever the camera changes, and the axis handles over it.
  const layers = useMemo(() => ({
    scene: { layer: createRoomLayer(scene, camera) }, axes: { layer: axisMove.layer },
  }), [scene, camera, axisMove]);

  const [height, setHeight] = useState(CANVAS.value);
  const picked = selection.current.length === 1 ? selection.current[0]! : null;
  return (
    <>
      <div className="room-bars">
        <ToolPalette include={ROOM_TOOLS} orientation="horizontal" />
        <Bar label="Edit">
          <ActionButton id="undo" />
          <ActionButton id="redo" />
        </Bar>
      </div>
      <section className="room-stage" aria-label="Room">
        {/* --8<-- [start:scene-canvas] */}
        <SceneCanvas
          className="room-canvas"
          height={height}
          scene={scene}
          selection={selection}
          features={FEATURES}
          tools={tools}
          ambient={ambient}
          poseDescriptor={poseDescriptor}
          geometry={geometry}
          layers={layers}
          onResize={(next) => { size.current = next; }}
          claimKeys
        >
          <Marquee3d world={world} selection={selection} />
        </SceneCanvas>
        {/* --8<-- [end:scene-canvas] */}
      </section>
      <ResizeHandle
        orientation="horizontal" {...CANVAS} value={height} onInput={setHeight} onChange={setHeight}
        aria-label="Resize canvas"
      />
      {/* Last: its camera figure changes on every frame of an orbit. */}
      <Readout scene={scene} id={picked} camera={camera} />
    </>
  );
}
