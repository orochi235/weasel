import { useState } from 'react';
import { SceneCanvas, asNodeId, springPose, tweenPose, useScene, useSceneAdapter } from '@weasel-js/core';
import { useAnimator } from '@weasel-js/animator/react';
import { solid } from '@weasel-js/paint';
import { Button } from '@weasel-js/ui/components/Button';
import { Checkbox } from '@weasel-js/ui/components/Checkbox';
import { DemoStage } from './DemoStage';

const W = 400, H = 300, SIZE = 40, INSET = 30;
const BLOCK = { id: 'block', x: INSET, y: INSET, width: SIZE, height: SIZE, fill: { paint: solid('#7ab8d4') } };
const ID = asNodeId(BLOCK.id);
const CORNERS = [
  { name: 'top left', x: INSET, y: INSET },
  { name: 'top right', x: W - INSET - SIZE, y: INSET },
  { name: 'bottom left', x: INSET, y: H - INSET - SIZE },
  { name: 'bottom right', x: W - INSET - SIZE, y: H - INSET - SIZE },
];

export function PoseBlendDemo() {
  const scene = useScene({ items: [BLOCK] });
  const adapter = useSceneAdapter(scene);
  const animator = useAnimator();
  const [spring, setSpring] = useState(false);

  const send = (x: number, y: number) => {
    const to = { ...scene.get(ID)!.pose, x, y };
    if (spring) springPose(animator, adapter, { id: ID, to, preset: 'wobbly' });
    else tweenPose(animator, adapter, { id: ID, to, ms: 900 });
  };

  return (
    <div>
      <div className="ckd-toolbar">
        {CORNERS.map((c) => (
          <Button key={c.name} onClick={() => send(c.x, c.y)}>{c.name}</Button>
        ))}
        <Checkbox isSelected={spring} onChange={setSpring}>spring</Checkbox>
      </div>
      <DemoStage width={W} height={H}>
        <SceneCanvas className="ckd-canvas" scene={scene} />
      </DemoStage>
    </div>
  );
}
