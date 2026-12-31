import { useMemo, useState } from 'react';
import { solid } from '@weasel-js/paint';
import { commitOps, type RectPose, SceneCanvas, type Tool, useScene, WeaselProvider } from '@weasel-js/core';
import {
  createToolOptionValues, defineAction, defineTool, resolveParams, shareToolOptions, type Action, type InvocationCtx,
  type ToolOptionsSpec, type ToolOptionShare,
} from '@weasel-js/routing';
import { lerp, pointSegmentDistance, pxReach, ellipsePath } from '@weasel-js/geom';
import { pref, PX_UNIT } from '@weasel-js/prefs';
import { brushRing } from '@weasel-js/cursor';
import { shareBrushSize } from '@weasel-js/brush';
import { ToolPalette } from '@weasel-js/ui/components/ToolPalette';
import { ActiveToolOptionsBar } from '@weasel-js/ui/components/ToolOptionsBar';
import { Checkbox } from '@weasel-js/ui/components/Checkbox';
import { DemoStage } from './DemoStage';
import { useSelection } from '@weasel-js/editing';
import * as coreOps from '@weasel-js/core/ops';

type Point = { x: number; y: number };
const DOT = '#5b7bd5';

type Act = (ctx: InvocationCtx<BrushParams>, at: readonly Point[], radius: number) => void;
/** A brush's params: its radius in screen px. */
type BrushParams = { radiusPx?: number };

/** A round brush whose drag runs `act` on the release, with the stroke's points and its radius in world units.
 *  `share` is laid over its options: sharing its size makes it every sharing brush's size. */
function brushTool(id: string, label: string, act: Act, share?: ToolOptionShare): Tool {
  const prefs = pref.group(label, {
    radiusPx: pref.number('Size', 16, { min: 4, max: 120, step: 1, control: 'slider', unit: PX_UNIT }),
  });
  const own: ToolOptionsSpec = { actionId: id, prefs, size: { option: 'radiusPx', times: 1.25 } };
  const options = shareToolOptions(own, share);
  const radiusOf = (p: Readonly<BrushParams> | undefined) => p?.radiusPx ?? prefs.children.radiusPx.default;
  const action: Action = defineAction<string, BrushParams>({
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

/** Points every `step` of travel along `trail`, from its first: samples a fast stroke
 *  left far apart still get the points between them. */
function stepsAlong(trail: readonly Point[], step: number): Point[] {
  if (trail.length === 0 || !(step > 0)) return [...trail];
  const out = [trail[0]!];
  let next = step;
  let walked = 0;
  for (let i = 1; i < trail.length; i++) {
    const a = trail[i - 1]!, b = trail[i]!;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    for (; next <= walked + len; next += step) {
      const t = (next - walked) / len;
      out.push({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
    }
    walked += len;
  }
  return out;
}

/** One dot per radius of travel along the stroke. */
const dots: Act = ({ deps }, trail, r) => {
  const scene = deps.scene!;
  const ops = stepsAlong(trail, r).map((p) => {
    const pose = { x: p.x - r, y: p.y - r, width: 2 * r, height: 2 * r };
    const node = { id: scene.mintId(), kind: 'mark', layer: 'default', parent: null, pose, data: { path: ellipsePath(pose), fill: { paint: solid(DOT) } } };
    return coreOps.insert({ node, label: 'Dots' });
  });
  commitOps(deps, ops, 'Dots');
};

/** Every dot whose center the stroke passed within its radius, between its samples too. */
const erase: Act = ({ deps }, trail, r) => {
  const scene = deps.scene!;
  const hit = [...scene.nodes.values()].filter((n) => {
    const b = n.pose as RectPose;
    const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    return trail.some((p, i) => {
      const a = trail[Math.max(0, i - 1)]!;
      return pointSegmentDistance(cx, cy, a.x, a.y, p.x, p.y) <= r;
    });
  });
  commitOps(deps, hit.map((node) => coreOps.delete({ node, label: 'Erase' })), 'Erase');
};

/** Both brushes, their sizes shared or each its own. */
function brushes(shared: boolean): Record<string, Tool> {
  const share = shared ? shareBrushSize({ size: { option: 'radiusPx' } }) : undefined;
  return { dots: brushTool('dots', 'Dots', dots, share), erase: brushTool('erase', 'Erase', erase, share) };
}

export function SharedBrushSizeDemo() {
  const scene = useScene({ systemLayers: [{ id: 'default' }] });
  const selection = useSelection({ scene, mode: 'multiple' });
  const [values] = useState(createToolOptionValues);
  const [shared, setShared] = useState(false);
  const registry = useMemo(() => brushes(shared), [shared]);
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
            selection={selection}
            tools={registry}
            defaultActiveTool="dots"
            toolOptionValues={values}
          />
        </DemoStage>
      </div>
    </WeaselProvider>
  );
}
