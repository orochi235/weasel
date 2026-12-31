import { useMemo } from 'react';
import { ANCHOR_HIT_BASE_PX, composeAffordanceLayer, SceneCanvas } from '@weasel-js/core';
import type { AffordanceRegion } from '@weasel-js/core';
import type { Action, InvocationCtx, OngoingHandle } from '@weasel-js/routing';
import type { CurveRepresentation } from '@weasel-js/geom/curves';
import { anchorsOf, closesOnSeam, renderLayerOf, REPS, setAnchors, withAnchorAt, type CurveScene } from './curveScene';
import { createAnchorsLayer, createCurvatureCombLayer, createInflectionsLayer } from './overlays';
import { ReadoutHud } from './ReadoutHud';
import { DemoStage } from '../DemoStage';

export type Overlay = 'anchors' | 'comb' | 'inflections';

interface AnchorScratch {
  anchorIndex: number;
}

/** One representation's curve over the anchors every panel shares. */
export function RepresentationPanel({ rep, scene, overlays }: {
  rep: CurveRepresentation;
  scene: CurveScene;
  overlays: readonly Overlay[];
}) {
  const layerVisibility = useMemo(
    () => Object.fromEntries(REPS.map((r) => [renderLayerOf(r.kind), r.kind === rep.kind])),
    [rep.kind],
  );

  // The shared anchors are not the drawn path's anchors (NURBS flattens to a polyline), so the
  // kit's path editing would grab the wrong points. Declared as affordance regions, they still
  // get the kit's hit-test, claim, and drag.
  const layerId = `curve-lab-anchor-handles-${rep.kind}`;
  const actionId = `curveLab.dragAnchor.${rep.kind}`;

  const handlesLayer = useMemo(() => composeAffordanceLayer(layerId, 'Curve anchor handles', [{
    id: layerId,
    regions: (): AffordanceRegion[] => {
      const all = anchorsOf(scene);
      // A seam's last anchor stands on its first, so the first's one handle moves both.
      return (closesOnSeam(scene) ? all.slice(0, -1) : all).map((a, i) => ({
        id: `anchor-${i}`,
        targetId: null,
        shape: { kind: 'point', x: a.x, y: a.y, hitRadiusPx: ANCHOR_HIT_BASE_PX },
        cursor: 'grab',
        strength: 'exclusive',
        claimedKinds: ['pointer'],
        bind: () => ({ initialScratch: { anchorIndex: i } satisfies AnchorScratch }),
      }));
    },
  }]), [scene, layerId]);

  const dragAnchor = useMemo<Action>(() => ({
    id: actionId,
    label: 'Drag curve anchor',
    defaultBinding: { kind: 'drag', target: `affordance:layer:${layerId}` },
    activeCursor: 'grabbing',
    invoker: {
      timing: 'ongoing',
      start(ctx: InvocationCtx): OngoingHandle {
        const index = (ctx.drag?.affordance?.payload as AnchorScratch | undefined)?.anchorIndex;
        const origin = index === undefined ? undefined : anchorsOf(scene)[index];
        if (index === undefined || !origin) return {};
        const from = ctx.drag!.start;
        // Every move goes to the journal, and its commit leaves one entry: the drag is one undo step.
        const journal = scene.history.beginJournal({ label: 'Move anchor' });
        const to = (at: InvocationCtx) => {
          setAnchors(scene, withAnchorAt(anchorsOf(scene), index, {
            x: origin.x + (at.world.x - from.x),
            y: origin.y + (at.world.y - from.y),
          }, closesOnSeam(scene)));
        };
        return {
          kind: 'move-curve-anchor',
          onMove: to,
          onEnd: (at, reason) => {
            if (reason !== 'commit') return journal.cancel();
            to(at);
            journal.commit();
          },
        };
      },
    },
  }), [actionId, scene, layerId]);
  const actions = useMemo(() => ({ [actionId]: dragAnchor }), [actionId, dragAnchor]);

  const getAnchors = () => anchorsOf(scene);
  const layers = {
    anchorsOverlay: overlays.includes('anchors') ? { layer: createAnchorsLayer(getAnchors), after: 'scene' } : undefined,
    combOverlay: overlays.includes('comb') ? { layer: createCurvatureCombLayer(rep, getAnchors), after: 'scene' } : undefined,
    inflectionsOverlay: overlays.includes('inflections') ? { layer: createInflectionsLayer(rep, getAnchors), after: 'scene' } : undefined,
    // The handles go with the anchors they grab: a hidden anchor takes no press.
    anchorHandles: overlays.includes('anchors') ? { layer: handlesLayer } : undefined,
  };

  return (
    <div className="curve-lab-panel">
      <div className="curve-lab-panel-title">{rep.label}</div>
      <DemoStage width={360} height={360}>
        <SceneCanvas
          className="ckd-canvas"
          scene={scene}
          layerVisibility={layerVisibility}
          actions={actions}
          layers={layers}
        />
      </DemoStage>
      <ReadoutHud rep={rep} anchors={anchorsOf(scene)} />
    </div>
  );
}
