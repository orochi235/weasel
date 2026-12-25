import { useSyncExternalStore } from 'react';
import { documentPose, effectivePose, type RectPose } from '@weasel-js/core';
import { decimal, qty } from '@weasel-js/quantity';
import { StatRow } from '@weasel-js/ui/components/StatRow';
import { ID, type WalkerScene } from './walker';

/** `n` to the nearest whole number, a negative with a true minus sign. */
const whole = (n: number): string => qty(n, decimal({ places: 0, grouping: false })).text;
/** A pose's corner as the readout writes it, in world units. */
const corner = (pose: RectPose | undefined): string => (pose ? `${whole(pose.x)}, ${whole(pose.y)}` : 'None');

/**
 * Where the document holds the body and the front leg, and where each is drawn. It renders again on every change to
 * the scene, and on every frame the rig shows a pose through the overrides, which change the drawing and never the
 * scene's version.
 */
// --8<-- [start:pose-readout]
export function PoseReadout({ scene }: { scene: WalkerScene }) {
  useSyncExternalStore(scene.subscribe, scene.getVersion, scene.getVersion);
  useSyncExternalStore(scene.overrides.subscribe, scene.overrides.getGeneration, scene.overrides.getGeneration);
  const body = scene.get(ID.body);
  const leg = scene.get(ID.frontLeg);
  return (
    <StatRow
      className="walk-readout"
      aria-label="Readout"
      stats={[
        { label: 'Body committed', value: corner(body && documentPose(scene, body)) },
        { label: 'Leg committed', value: corner(leg && documentPose(scene, leg)) },
        // Last: they change on every frame of the walk.
        { label: 'Body shown', value: corner(body && effectivePose(scene, body)) },
        { label: 'Leg shown', value: corner(leg && effectivePose(scene, leg)) },
      ]}
    />
  );
}
// --8<-- [end:pose-readout]
