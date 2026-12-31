import { useEffect, useState } from 'react';
import { solidStroke, type ColorSpace, type Stroke } from '@weasel-js/paint';
import type { Path } from '@weasel-js/geom';
import { asNodeId, pathNode, SceneCanvas, useScene } from '@weasel-js/core';
import {
  cycleVertexColors,
  rainbowVertexColors,
  solidVertexColors,
  staggerVertexColors,
  tweenVertexColors,
} from '@weasel-js/animator';
import { useAnimator } from '@weasel-js/animator/react';
import { Button } from '@weasel-js/ui/components/Button';
import { Checkbox } from '@weasel-js/ui/components/Checkbox';
import { DemoStage } from './DemoStage';

const ANCHORS = 7;
const RAINBOW = rainbowVertexColors(ANCHORS);
const RED = solidVertexColors(ANCHORS, 0.95, 0.25, 0.3);
const WHITE = solidVertexColors(ANCHORS, 1, 1, 1);

type WaveData = { path: Path; stroke: Stroke & { vertexColors: number[] } };

// A seven-anchor wave whose stroke carries one RGBA per anchor.
function wave(id: string, y: number) {
  let d = `M40 ${y}`;
  for (let i = 1; i < ANCHORS; i++) d += ` Q${10 + 60 * i} ${y + (i % 2 ? -40 : 40)} ${40 + 60 * i} ${y}`;
  return pathNode(id, d, { stroke: { ...solidStroke('#ffffff', 10), vertexColors: RAINBOW } });
}

export function VertexColorAnimationDemo() {
  const scene = useScene<WaveData, 'default'>({
    systemLayers: [{ id: 'default' }],
    initial: [wave('cycle', 50), wave('tween', 120), wave('stagger', 190)],
  });
  const animator = useAnimator();
  const [cycling, setCycling] = useState(true);
  const [oklch, setOklch] = useState(false);

  // Every helper below blends its colors in this space.
  const interpolation: ColorSpace = oklch ? 'oklch' : 'rgb';

  useEffect(() => {
    if (!cycling) return;
    const cycle = cycleVertexColors(animator, {
      id: 'cycle',
      channel: 'stroke',
      msPerCycle: 4000,
      direction: -1,
      interpolation,
    });
    return () => cycle.cancel();
  }, [animator, cycling, interpolation]);

  // Writes a wave's next colors, the rainbow or `other`, and answers the change to animate. The
  // node holds them at once: an animation paints over it until it ends. Runs on one node add, so
  // a click mid-run turns back from the colors on screen.
  const flip = (id: string, other: number[]) => {
    const { id: node, data } = scene.get(asNodeId(id))!;
    const from = data.stroke.vertexColors;
    const to = from === RAINBOW ? other : RAINBOW;
    scene.update(node, { data: { ...data, stroke: { ...data.stroke, vertexColors: to } } });
    return { id, channel: 'stroke' as const, from, to, interpolation };
  };
  const tween = () => tweenVertexColors(animator, { ...flip('tween', RED), ms: 800 });
  const stagger = () => staggerVertexColors(animator, { ...flip('stagger', WHITE), anchorMs: 400, perAnchorDelay: 120 });

  return (
    <div className="ckd-demo">
      <div className="ckd-toolbar">
        <Button onClick={() => setCycling((c) => !c)}>
          {cycling ? 'stop cycle' : 'cycle'}
        </Button>
        <Checkbox isSelected={oklch} onChange={setOklch}>OKLCh</Checkbox>
        <Button onClick={tween}>tween</Button>
        <Button onClick={stagger}>stagger</Button>
      </div>
      <DemoStage width={440} height={240}>
        <SceneCanvas className="ckd-canvas" scene={scene} animator={animator} />
      </DemoStage>
    </div>
  );
}
