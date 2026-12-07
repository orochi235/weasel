import { identityKeyOf } from '@weasel-js/registry';
import type { ComponentProps, ReactNode, RefObject } from 'react';
import { CanvasStack } from '../canvas/CanvasStack';
import type { CanvasLayerDescriptor } from '../canvas/useLayerScheduler';
import { DragOverlay, type UseDragDropResult } from '../dragdrop/DragDropRuntime';
import type { Instrument, RenderContext } from '../instrument/types';
import type { TrialRulersPart } from '../rulers/rulersPart';
import { DEFAULT_VIEW } from '../state/view';
import type { TrialCamera } from './useTrialCamera';

/** What a trial's content is drawn from. */
export interface TrialContentSources {
  instrument: Instrument;
  ctx: RenderContext<unknown, unknown>;
  cam: TrialCamera;
  /** The canvas layers, with any drag's feedback over them. */
  layers: CanvasLayerDescriptor[];
  dragDrop: UseDragDropResult;
  canvasHost: RefObject<HTMLDivElement | null>;
  ticks: ComponentProps<typeof CanvasStack>['ticks'];
  setView: (view: unknown) => void;
  /** The camera's rulers, where its instrument offers them. */
  rulers: TrialRulersPart | null;
}

/** The instrument's `render`, called in a component of its own: the hooks it uses are this component's, under the
 *  trial's providers, rather than the trial's. */
function InstrumentOutput({
  instrument,
  ctx,
}: {
  instrument: Instrument;
  ctx: RenderContext<unknown, unknown>;
}): ReactNode {
  return instrument.render(ctx);
}

/**
 * The instrument's output inside whichever camera it declares: a canvas stack with its drop target and drag
 * overlay, another camera's own body, or the bare output.
 */
export function renderTrialContent({
  instrument,
  ctx,
  cam,
  layers,
  dragDrop,
  canvasHost,
  ticks,
  setView,
  rulers,
}: TrialContentSources): ReactNode {
  const { camera, view2d } = cam;
  const output = (
    // Keyed by `render`, so an instrument replaced with another one mounts its output afresh, hooks and all.
    <InstrumentOutput key={identityKeyOf(instrument.render)} instrument={instrument} ctx={ctx} />
  );
  if (camera?.kind === 'canvas') {
    const canvas = camera.capability;
    return (
      <div ref={canvasHost} className="lk-trial__canvas-host">
        <CanvasStack
          layers={layers}
          view={view2d ?? DEFAULT_VIEW}
          onViewChange={setView}
          worldSpec={canvas.worldSpec}
          onResize={cam.placement.place}
          minZoom={canvas.minZoom}
          maxZoom={canvas.maxZoom}
          ticks={ticks}
          gestures={cam.gestures}
          onHome={cam.home}
          contributions={rulers?.contributions}
        >
          {output}
          {instrument.dragDrop ? dragDrop.target : null}
          {rulers?.chrome}
        </CanvasStack>
        <DragOverlay drag={dragDrop.drag} />
      </div>
    );
  }
  if (camera) return cam.body(output, ctx, rulers);
  return output;
}
