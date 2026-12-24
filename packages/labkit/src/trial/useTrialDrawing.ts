import { useLayoutEffect } from 'react';
import { useStore } from 'zustand/react';
import type { CanvasLayerDescriptor } from '../canvas/useLayerScheduler';
import type { Instrument } from '../instrument/types';
import { useTrialRulersPart } from '../rulers/rulersPart';
import type { TrialGuides } from '../rulers/trialGuides';
import type { LabStore } from '../state/store';
import { createRenderContext, type RenderContextSources } from './renderContext';
import { type TrialBodySources, useTrialBody } from './useTrialBody';
import type { TrialCamera } from './useTrialCamera';
import type { useTrialClock } from './useTrialClock';
import { type TrialLayerStackSources, useTrialLayerStack } from './useTrialLayerStack';

/** What a trial draws from: its render context's sources, less the ones its camera, layers, clock and guides give. */
export interface TrialDrawingSources
  extends Omit<
    RenderContextSources,
    'emit' | 'setView' | 'zoom' | 'setZoom' | 'visibleLayers' | 'clock' | 'snap'
  > {
  store: LabStore;
  instrument: Instrument;
  snapshot: TrialLayerStackSources['snapshot'] & TrialBodySources['snapshot'];
  cam: TrialCamera;
  canvasHost: TrialBodySources['canvasHost'];
  guides: TrialGuides;
  clock: ReturnType<typeof useTrialClock>;
  /** Hands on the layers the trial's canvas draws, after each commit that changes them. */
  keepLayers: (layers: readonly CanvasLayerDescriptor[]) => void;
}

/** What a trial draws: its layers, the render context its instrument reads, its body, and the chrome that goes with
 *  the body. */
export function useTrialDrawing({
  store,
  instrument,
  snapshot,
  cam,
  canvasHost,
  guides,
  clock,
  keepLayers,
  ...context
}: TrialDrawingSources) {
  const { record, config, over } = context;
  const updateTrialState = useStore(store, (s) => s.updateTrialState);
  const rulers = useTrialRulersPart(instrument, guides, cam.view2d);
  const layerStack = useTrialLayerStack({
    instrument,
    state: record.state,
    config,
    over,
    clock: clock.handle?.clock,
    snapshot,
  });
  const { canvasLayers, visibleLayers } = layerStack;
  useLayoutEffect(() => keepLayers(canvasLayers), [keepLayers, canvasLayers]);

  const ctx = createRenderContext({
    ...context,
    emit: snapshot,
    setView: cam.setView,
    zoom: cam.zoom,
    setZoom: cam.setZoom,
    visibleLayers,
    clock: clock.handle?.clock,
    snap: guides.snap,
  });
  const { body, extraChrome } = useTrialBody({
    instrument,
    state: record.state,
    getState: () => (store.getState().trials.find((t) => t.id === record.id) ?? record).state,
    config,
    setState: (next) => updateTrialState(record.id, next as never),
    snapshot,
    layerStack,
    ctx,
    cam,
    canvasHost,
    ticks: clock.ticks,
    rulers,
  });
  return { ctx, body, extraChrome };
}
