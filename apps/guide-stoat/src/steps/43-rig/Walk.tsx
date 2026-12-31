import { useMemo, useRef, useState } from 'react';
import { useAnimator } from '@weasel-js/animator/react';
import { HOME_VIEW, SceneCanvas, WeaselProvider, fitViewToBounds, useRig } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import { useElementSize } from '@weasel-js/routing/react';
import { ThemeProvider } from '@weasel-js/theme/react';
import { ResizeHandle } from '@weasel-js/ui/components/ResizeHandle';
import { AnimatedTimeline } from '@weasel-js/ui/components/Timeline';
import { ICONS } from '../36-large/icons';
import { stoatTheme } from '../31-themes/theme';
import { PoseReadout } from './PoseReadout';
import { useWalkCycle } from './useWalkCycle';
import { BINDINGS, SKINS, WALKER, WALK_BOUNDS, createWalkerScene } from './walker';
import './Walk.css';

/** The canvas's height before its seam is dragged, and how far the seam may go, in CSS pixels. Its width is the
 *  example's. */
const CANVAS = { value: 240, min: 160, max: 300 };

/** The view that shows the whole walk in a canvas of this size, at 100% where it fits. A canvas not measured yet, at 0,
 *  keeps the home view. */
export function walkView(width: number, height: number): View {
  if (width === 0) return HOME_VIEW;
  return fitViewToBounds(WALK_BOUNDS, { width, height }, HOME_VIEW, { padding: 8, maxScale: 1 }) ?? HOME_VIEW;
}

/** Stoat's theme, followed in the system's color mode, and the kit's providers with Stoat's glyphs, above the app. */
export function Walk() {
  return (
    <ThemeProvider theme={stoatTheme} selection={{ mode: 'auto' }} className="walk">
      <WeaselProvider icons={ICONS}><WalkApp /></WeaselProvider>
    </ThemeProvider>
  );
}

// --8<-- [start:walk-app]
function WalkApp() {
  // The walker's document, made new on each visit: the example keeps no session.
  const [scene] = useState(createWalkerScene);
  // One animator, on one frame loop, plays the clip.
  const animator = useAnimator();
  // The skeleton bound to the scene: the body and head ride the hip, and each leg's path bends by its skin.
  const rig = useRig({ scene, skeleton: WALKER, bindings: BINDINGS, skins: SKINS });
  const timeline = useWalkCycle(animator, scene, rig);
  const [height, setHeight] = useState(CANVAS.value);
  // The camera fits the walker to the canvas, again whenever the frame or the seam resizes it.
  const stage = useRef<HTMLElement>(null);
  const { width } = useElementSize(stage);
  const view = useMemo(() => walkView(width, height), [width, height]);
  // --8<-- [end:walk-app]
  // --8<-- [start:scene-canvas]
  return (
    <>
      <section ref={stage} className="walk-stage" aria-label="Walker">
        {/* No features: nothing here is edited by hand, so the canvas only draws. */}
        <SceneCanvas className="walk-canvas" height={height} view={view} scene={scene} animator={animator} />
      </section>
      <ResizeHandle
        orientation="horizontal" {...CANVAS} value={height} onInput={setHeight} onChange={setHeight}
        aria-label="Resize canvas"
      />
      {timeline && <AnimatedTimeline className="walk-timeline" handle={timeline} />}
      {/* Last: its shown figures change on every frame of the walk. */}
      <PoseReadout scene={scene} />
    </>
  );
  // --8<-- [end:scene-canvas]
}
