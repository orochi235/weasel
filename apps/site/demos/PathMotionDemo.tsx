import { useState } from 'react';
import { solid, solidStroke, type Fill, type Stroke } from '@weasel-js/paint';
import { easeInOutCubic, pathFromD, type Path } from '@weasel-js/geom';
import { SceneCanvas, asNodeId, pathMotion, pathNode, tweenPose, useScene, useSceneAdapter } from '@weasel-js/core';
import { useAnimator } from '@weasel-js/animator/react';
import { Button } from '@weasel-js/ui/components/Button';
import { Checkbox } from '@weasel-js/ui/components/Checkbox';
import { DemoStage } from './DemoStage';

const TRACK = pathFromD('M 50 240 C 50 60 200 60 240 150 S 430 240 430 60');
const RIDER = asNodeId('rider');

export function PathMotionDemo() {
  const scene = useScene<{ path?: Path; fill?: Fill; stroke?: Stroke }, 'default'>({
    systemLayers: [{ id: 'default' }],
    initial: [
      pathNode('track', TRACK, { stroke: solidStroke('#9aa7b4', 2) }),
      { id: RIDER, kind: 'mark', layer: 'default', pose: { x: 30, y: 230, width: 40, height: 20 }, data: { fill: { paint: solid('#d4774f') } } },
    ],
  });
  const adapter = useSceneAdapter(scene);
  const animator = useAnimator();
  const [orient, setOrient] = useState(true);

  const ride = () => {
    const motion = pathMotion(TRACK, { orient });
    // Unoriented, pathMotion keeps the rider's own rotation, which an oriented ride left at the track's end tangent.
    const from = { ...scene.get(RIDER)!.pose, rotation: 0 };
    tweenPose(animator, adapter, {
      id: RIDER, from, to: motion.at(from, 1), geometry: motion, ms: 2400, easing: easeInOutCubic,
    });
  };

  return (
    <div>
      <div className="ckd-toolbar">
        <Button onClick={ride}>ride</Button>
        <Checkbox isSelected={orient} onChange={setOrient}>turn with the path</Checkbox>
      </div>
      <DemoStage width={480} height={300}>
        <SceneCanvas className="ckd-canvas" scene={scene} />
      </DemoStage>
    </div>
  );
}
