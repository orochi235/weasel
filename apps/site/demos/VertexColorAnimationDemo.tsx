import { useEffect, useRef, useState } from 'react';
import { solidStroke, type Stroke } from '@weasel-js/paint';
import { asNodeId, SceneCanvas, useScene, pathNode } from '@weasel-js/core';
import type { Path } from '@weasel-js/geom';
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

const W = 440, H = 240;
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
  const interpolation = oklch ? 'oklch' : 'rgb';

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

  // Where each wave's last tween or stagger was headed. Runs on one node add, each starting
  // from the last one's end, so a click mid-run turns back from the colors on screen.
  const heading = useRef<Record<string, number[]>>({});

  // Toggle between the rainbow and `other`. The animation's colors are an
  // override that ends with it, so `commit` writes the final colors to the node.
  const nextColors = (id: string, other: number[]) => {
    const node = scene.get(asNodeId(id))!;
    const from = heading.current[id] ?? node.data.stroke.vertexColors;
    const to = from.every((v, i) => v === RAINBOW[i]) ? other : RAINBOW;
    heading.current[id] = to;
    const commit = () => {
      const at = scene.get(node.id)!;
      scene.update(node.id, { data: { ...at.data, stroke: { ...at.data.stroke, vertexColors: heading.current[id]! } } });
    };
    return { from, to, commit };
  };

  const tween = () => {
    const { from, to, commit } = nextColors('tween', RED);
    tweenVertexColors(animator, { id: 'tween', channel: 'stroke', from, to, ms: 800, interpolation, onDone: commit });
  };

  const stagger = () => {
    const { from, to, commit } = nextColors('stagger', WHITE);
    staggerVertexColors(animator, {
      id: 'stagger', channel: 'stroke', from, to, anchorMs: 400, perAnchorDelay: 120, interpolation, onDone: commit,
    });
  };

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
      <DemoStage width={W} height={H}>
        <SceneCanvas
          className="ckd-canvas"
          scene={scene}
          animator={animator}
          selectable={false}
        />
      </DemoStage>
    </div>
  );
}
