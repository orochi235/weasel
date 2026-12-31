import { useMemo, useState } from 'react';
import { shareBrushSize } from '@weasel-js/brush';
import { commitOps, pathNode, SceneCanvas, useScene, WeaselProvider, type RectPose } from '@weasel-js/core';
import * as coreOps from '@weasel-js/core/ops';
import { brushRing } from '@weasel-js/cursor';
import { ellipsePath, pointSegmentDistance, polylineFromPoints, pxReach, stationsAlongPath } from '@weasel-js/geom';
import { solid } from '@weasel-js/paint';
import { pref, PX_UNIT } from '@weasel-js/prefs';
import {
  createToolOptionValues, defineAction, defineTool, resolveParams, shareToolOptions,
  type InvocationCtx, type ToolOptionShare,
} from '@weasel-js/routing';
import { Checkbox } from '@weasel-js/ui/components/Checkbox';
import { ActiveToolOptionsBar } from '@weasel-js/ui/components/ToolOptionsBar';
import { ToolPalette } from '@weasel-js/ui/components/ToolPalette';
import { DemoStage } from './DemoStage';

type Point = { x: number; y: number };
/** A brush's params: its radius in screen px. */
type BrushParams = { radiusPx?: number };
type Act = (ctx: InvocationCtx<BrushParams>, trail: readonly Point[], radius: number) => void;

/** A round brush whose drag runs `act` on the release, with the stroke's points and its radius in world units.
 *  `share` is laid over its options: sharing its size makes it every sharing brush's size. */
function brushTool(id: string, label: string, act: Act, share?: ToolOptionShare) {
  const prefs = pref.group(label, {
    radiusPx: pref.number('Size', 16, { min: 4, max: 120, step: 1, control: 'slider', unit: PX_UNIT }),
  });
  const options = shareToolOptions({ actionId: id, prefs, size: { option: 'radiusPx', times: 1.25 } }, share);
  const radiusOf = (p: Readonly<BrushParams> | undefined) => p?.radiusPx ?? prefs.children.radiusPx.default;
  const action = defineAction<string, BrushParams>({
    id, label, params: prefs, requires: ['scene', 'view', 'applyOps', 'operands'],
    cursor: (params) => brushRing(radiusOf(params)),
    invoker: {
      timing: 'ongoing',
      start(ctx, opts) {
        const radiusPx = radiusOf(resolveParams(opts?.params));
        // The dispatcher's trail, from the press; on the release it ends where the pointer lifted.
        let trail: readonly Point[] = [ctx.world];
        return {
          cursor: () => brushRing(radiusPx),
          overlay: () => ({ kind: 'brush', points: trail, radiusPx }),
          onMove: (move: InvocationCtx) => { trail = move.drag?.points ?? trail; },
          onEnd: (end: InvocationCtx, reason: 'commit' | 'cancel') => {
            if (reason !== 'commit') return;
            act(ctx, end.drag?.points ?? trail, pxReach(radiusPx, ctx.deps.view?.get().scale ?? { x: 1, y: 1 }));
          },
        };
      },
    },
  });
  return defineTool({ id, presentation: { label }, bindings: [{ spec: { kind: 'drag' }, actionId: id }], actions: [action], options });
}

/** One dot per radius of travel along the stroke. */
const dots: Act = ({ deps }, trail, r) => {
  const ops = stationsAlongPath(polylineFromPoints(trail), { spacing: r }).map(({ point }) => {
    const dot = ellipsePath({ x: point.x - r, y: point.y - r, width: 2 * r, height: 2 * r });
    return coreOps.insert({ node: pathNode(deps.scene!.mintId(), dot, { fill: { paint: solid('#5b7bd5') } }, { parent: null }) });
  });
  commitOps(deps, ops, 'Dots');
};

/** Every dot whose center the stroke passed within its radius, between its samples too. */
const erase: Act = ({ deps }, trail, r) => {
  const hit = [...deps.scene!.nodes.values()].filter((n) => {
    const b = n.pose as RectPose;
    const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    return trail.some((p, i) => {
      const a = trail[Math.max(0, i - 1)]!;
      return pointSegmentDistance(cx, cy, a.x, a.y, p.x, p.y) <= r;
    });
  });
  commitOps(deps, hit.map((node) => coreOps.delete({ node })), 'Erase');
};

/** Both brushes, their sizes shared or each its own. */
function brushes(shared: boolean) {
  const share = shared ? shareBrushSize({ size: { option: 'radiusPx' } }) : undefined;
  return { dots: brushTool('dots', 'Dots', dots, share), erase: brushTool('erase', 'Erase', erase, share) };
}

export function SharedBrushSizeDemo() {
  const scene = useScene({ systemLayers: [{ id: 'default' }] });
  const [values] = useState(createToolOptionValues);
  const [shared, setShared] = useState(false);
  const tools = useMemo(() => brushes(shared), [shared]);
  return (
    <WeaselProvider>
      <div className="ckd-demo">
        <ToolPalette orientation="horizontal" />
        <Checkbox isSelected={shared} onChange={setShared}>Share brush size</Checkbox>
        <ActiveToolOptionsBar values={values} />
        <DemoStage width={520} height={300}>
          <SceneCanvas
            className="ckd-canvas"
            backgroundFill={{ color: '#f4f1ea' }}
            scene={scene}
            tools={tools}
            defaultActiveTool="dots"
            toolOptionValues={values}
          />
        </DemoStage>
      </div>
    </WeaselProvider>
  );
}
