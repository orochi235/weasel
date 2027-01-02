/** What a press inside a `<CanvasView>` lands on: its chrome affordance, and the node it targets. */
import { useMemo } from 'react';
import type { RenderLayer } from 'core/layers/render';
import type { View } from 'core/viewport/view';
import { useLatest } from '@weasel-js/react';
import { useDeviceProfile } from 'core/device/useDeviceProfile';
import type { DepRegistry, SelectionApi } from '@weasel-js/routing';
import { anchorStateFrom, buildAffordanceAt, buildClassifyTarget } from '../hitTargets/affordanceAt';
import { useChromeAffordances } from '../SceneCanvas/useChromeAffordances';
import { viewEnvelope } from '../nodeDraw/drawEnvelope';
import { gateSnapshot } from '../sceneView/sceneLayerPaint';
import { nodeAtPointOf } from '../deps/nodeAtPoint';
import type { SurfaceViewInputs } from '../subviews/viewInputs';
import type { ViewRect } from '../subviews/canvasViewProps';
import type { CanvasViewHelpers } from './useViewHelpers';
import type { ViewRegistration, ViewRegistry } from '../subviews/viewRegistry';

export interface ViewPickingInputs {
  id: string;
  registry: ViewRegistry | null;
  inputs: SurfaceViewInputs | null;
  camera: () => View;
  rectNow: () => ViewRect;
  paintedStack: () => readonly RenderLayer<unknown>[];
  layerGate: Pick<ViewRegistration, 'layerIsPainted' | 'layerRanks'>;
  selectionNow: () => SelectionApi;
  helpersRef: { readonly current: CanvasViewHelpers<unknown> };
  depRegistryRef: { readonly current: DepRegistry | null };
}

/** This view's hit-testing: the surface's construction, against this view's chrome, camera and layer gate. */
export function useViewPicking({
  id, registry, inputs, camera, rectNow, paintedStack, layerGate, selectionNow, helpersRef, depRegistryRef,
}: ViewPickingInputs) {
  const inputsRef = useLatest(inputs);
  const rotationBadge = inputs?.rotationBadge ?? null;

  // Anchors are hit in this view's camera world, where its plane draws them.
  const getAnchorState = useMemo(() => anchorStateFrom(
    () => depRegistryRef.current,
    (id) => inputsRef.current?.planeOfNode?.(id, camera()) ?? null,
  ), [camera, depRegistryRef, inputsRef]);

  const { targetScale } = useDeviceProfile();

  // Sized as the surface's chrome is, by the device scale on the `targets` kit settings.
  const affordances = useChromeAffordances({
    targetScale, rotationBadge, policy: inputs?.policy, getAnchorState,
    handleHitRadius: inputs?.resizeHandles?.hitRadiusPx, edgeHandles: inputs?.resizeHandles?.edges, selectionChrome: inputs?.selectionChrome,
  });

  const affordanceAt = useMemo(() => {
    const inner = buildAffordanceAt({
      getChromeState: () => helpersRef.current.getChromeState(),
      getView: camera,
      affordances,
      getIsVisible: () => helpersRef.current.getIsVisible(),
      paintsChrome: (slot, stack) => helpersRef.current.paintsChrome?.(slot, stack) ?? true,
    });
    return (world: { x: number; y: number }) => {
      const surface = registry?.surface();
      if (registry && surface) {
        const stack = paintedStack();
        const top = surface.pressIn(
          world.x, world.y, camera(), rectNow(), viewEnvelope(surface.helpers?.(), helpersRef.current, id), stack, (layer) => registry.markerHit(id, layer, world),
        );
        return top ?? inner(world, stack);
      }
      return inner(world);
    };
  }, [id, affordances, rectNow, registry, camera, paintedStack, helpersRef]);

  // What this view picks under a point: the surface's picker, asked with this view's camera and layer gate.
  // Each pick takes one snapshot of the layer gate, asked once per candidate.
  const pickView = useMemo(() => () => ({
    ...camera(), layerIsPainted: gateSnapshot(layerGate.layerIsPainted), layerRanks: layerGate.layerRanks, viewId: id,
  }), [id, camera, layerGate]);
  const pickHere = useMemo(() => (world: { x: number; y: number }): string[] =>
    inputsRef.current?.pickEvery?.(world, pickView()) ?? [], [pickView, inputsRef]);
  // A drop target, or any single-best pick an action asks the `nodeAtPoint` dep for, as the gesture's own hit sees.
  const nodeAtPoint = useMemo(() => nodeAtPointOf(pickHere), [pickHere]);

  const classifyTarget = useMemo(() => buildClassifyTarget(
    () => selectionNow().get(),
    (world) => {
      const i = inputsRef.current;
      // This view's camera: the dispatcher converted with `clientToWorldHere`,
      // and a screen-pixel tolerance needs the scale that produced it. The
      // layer gate is this view's too, never the surface's.
      if (i?.pickBest) return i.pickBest(world, pickView());
      const ids = pickHere(world);
      return ids.length > 0 ? ids[ids.length - 1]! : null;
    },
    (id) => inputsRef.current?.kindOfNode?.(id),
    (id) => inputsRef.current?.doubleClickNames?.(id) ?? id,
  ), [selectionNow, inputsRef, pickHere, pickView]);

  return { affordanceAt, classifyTarget, nodeAtPoint };
}
