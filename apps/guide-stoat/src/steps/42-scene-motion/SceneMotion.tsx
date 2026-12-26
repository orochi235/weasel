import { useCallback, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { useAnimator } from '@weasel-js/animator/react';
import {
  BETWEEN_GESTURES, SceneCanvas, WeaselProvider, defineAction, fitViewToBounds, key, placedPagesOf, useAnimatedReflow,
  type Bounds, type FeaturePreset, type NodeId, type PoseTransitionSeat, type RectPose, type ReflowTransitionOptions,
  type Scene, type SceneCanvasApi, type View, type ViewportDims,
} from '@weasel-js/core';
import { useSelection } from '@weasel-js/editing';
import * as presets from '@weasel-js/editing/presets';
import { usePaperLayer } from '@weasel-js/editor';
import { ThemeProvider } from '@weasel-js/theme/react';
import { Bar } from '@weasel-js/ui/components/Bar';
import { ResizeHandle } from '@weasel-js/ui/components/ResizeHandle';
import { SidebarPanel } from '@weasel-js/ui/components/SidebarPanel';
import { icon } from '../../icons.gen';
import { useSplit } from '../37-views/split';
import { ActionButton } from '../31-themes/ActionButton';
import type { StoatLayer, StoatData } from '../36-large/model';
import { PAPER, createFirstScene } from '../40-export/document';
import { addBox, canAddBox } from '../40-export/edits';
import { ICONS } from '../36-large/icons';
import { stoatPreset } from '../40-export/preset';
import { stoatTheme } from '../31-themes/theme';
import { BoxList } from './BoxList';
import { easeCameraTo } from './camera';
import { useEntrance } from './entrance';
import { PoseReadout } from './PoseReadout';
import './SceneMotion.css';

/** The view before the canvas is measured, and the most the opening view zooms in: 90%. */
const START_VIEW: View = { x: -20, y: -20, scale: { x: 0.9, y: 0.9 } };
/** How far the opening view keeps the page in from the canvas's edges, in CSS pixels. */
const START_INSET = 18;

/** Where the view opens on a canvas of `size`: the first page whole, at 90% where there is room and smaller where
 *  there is not. Taken once, as the canvas is first measured; a later resize leaves the reader's camera alone. */
export function openingView(page: Bounds, size: ViewportDims): View {
  if (!(size.width > 0 && size.height > 0)) return START_VIEW;
  return fitViewToBounds(page, size, START_VIEW, { padding: START_INSET, maxScale: START_VIEW.scale.x }) ?? START_VIEW;
}
/** The canvas's height in CSS pixels. Its width is what the list leaves it. */
const CANVAS_HEIGHT = 340;
/** The list's width before its seam is dragged, and how far the seam may go where there is room, in CSS pixels. */
const LIST = { value: 200, min: 160, max: 320 };
/** How a sibling a layout moves travels to its new place. */
const GLIDE: ReflowTransitionOptions<RectPose> = { ms: 320, easing: 'easeOutCubic' };

// --8<-- [start:leave-right]
/** A removed box's ghost leaves to the right, the way an added one arrives, fading as it goes. */
const leaveRight = (pose: RectPose): RectPose => ({ ...pose, x: pose.x + pose.width });
// --8<-- [end:leave-right]

/** "Add box", registered on the canvas as a preset of one action, as Stoat registers it. */
function createAddBoxPreset(scene: Scene<StoatData, StoatLayer>): FeaturePreset {
  const action = defineAction({
    id: 'stoat.addBox',
    label: 'Add box',
    icon: icon('ui:add'),
    defaultBinding: [{ spec: { ...key('B'), phase: BETWEEN_GESTURES }, opts: { id: 'stoat.addBox.key' } }],
    invoker: { timing: 'immediate', run: () => addBox(scene) },
    enabled: () => canAddBox(scene),
  });
  return { id: 'stoat.addBox', label: 'Add box', actions: [action] };
}

/** Stoat's theme, followed in the system's color mode, and the kit's providers with Stoat's glyphs, above the app. */
export function SceneMotion() {
  return (
    <ThemeProvider theme={stoatTheme} selection={{ mode: 'auto' }} className="scene-motion">
      <WeaselProvider icons={ICONS}><SceneMotionApp /></WeaselProvider>
    </ThemeProvider>
  );
}

function SceneMotionApp() {
  // Stoat's first document, made new on each visit: the example keeps no session.
  const [scene] = useState(createFirstScene);
  useSyncExternalStore(scene.subscribe, scene.getVersion, scene.getVersion);
  const selection = useSelection({ scene, mode: 'multiple' });
  // --8<-- [start:animator]
  // One animator for the entrance and the glides. The camera runs on the canvas's own.
  const animator = useAnimator();
  useEntrance(scene, animator);
  // One transition for both props: the glides a layout's reflow makes, and those of an undo or a redo.
  const reflow = useAnimatedReflow(scene, animator, GLIDE);
  const seat = useMemo<PoseTransitionSeat<RectPose> | null>(
    () => reflow && { transition: reflow, exit: leaveRight },
    [reflow],
  );
  // --8<-- [end:animator]
  const [features] = useState<FeaturePreset[]>(() => [presets.draw, stoatPreset, createAddBoxPreset(scene)]);
  // Read once: nothing in the example adds, removes, or moves a page.
  const [pages] = useState(() => placedPagesOf(scene));
  const paper = usePaperLayer(pages, PAPER);
  const [canvas, setCanvas] = useState<SceneCanvasApi | null>(null);
  // The canvas's api as soon as it mounts, for the first measurement, which can come before the state above lands.
  const api = useRef<SceneCanvasApi | null>(null);
  const takeCanvas = useCallback((next: SceneCanvasApi | null) => {
    api.current = next;
    setCanvas(next);
  }, []);
  const opened = useRef(false);
  // The first size the canvas reports frames the first page; none after it moves the camera.
  const open = (size: ViewportDims) => {
    if (opened.current || !api.current || !(size.width > 0 && size.height > 0) || !pages[0]) return;
    opened.current = true;
    api.current.setView(openingView(pages[0], size));
  };
  const [dragged, setDragged] = useState(LIST.value);
  const { row, width, seam } = useSplit(LIST, dragged);
  // --8<-- [start:pick]
  // A pick in the list selects the box and takes the camera to it. A click on the canvas only selects.
  const pick = (id: NodeId) => {
    selection.set([id]);
    if (canvas) easeCameraTo(canvas, scene, id);
  };
  const picked = selection.current.length === 1 ? selection.current[0] : null;
  return (
    <>
      <Bar label="Edit">
        <ActionButton id="stoat.addBox" />
        <ActionButton id="undo" />
        <ActionButton id="redo" />
      </Bar>
      <div
        ref={row} className="scene-motion-body"
        style={{
          '--scene-motion-list-width': `${width}px`, '--scene-motion-canvas-height': `${CANVAS_HEIGHT}px`,
        } as CSSProperties}
      >
        {/* Positioned: the text editor mounts its overlay here, over the label being edited. */}
        <div className="scene-motion-stage">
          <SceneCanvas
            ref={takeCanvas}
            className="scene-motion-workspace"
            height={CANVAS_HEIGHT}
            scene={scene}
            selection={selection}
            features={features}
            layers={{ page: { layer: paper, before: 'scene' } }}
            defaultView={START_VIEW}
            onResize={open}
            reflowTransition={reflow}
            poseTransition={seat}
            claimKeys
          />
        </div>
        <ResizeHandle {...seam} invert onInput={setDragged} onChange={setDragged} aria-label="Resize list" />
        <SidebarPanel className="scene-motion-list" title="Boxes">
          <BoxList scene={scene} selection={selection} onPick={pick} />
        </SidebarPanel>
      </div>
      {/* Last: its figures change on every frame of a move. */}
      <PoseReadout scene={scene} id={picked} />
    </>
  );
}
// --8<-- [end:pick]
