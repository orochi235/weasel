import { useSyncExternalStore } from 'react';
import type { NodeId } from '@weasel-js/routing';
import { RAD_TO_DEG } from '@weasel-js/geom';
import type { Camera3d } from '@weasel-js/kernel3d';
import { decimal, qty } from '@weasel-js/quantity';
import { StatRow } from '@weasel-js/ui/components/StatRow';
import type { RoomScene } from './roomScene';

/** `n` to `places` decimals, a negative with a true minus sign. */
const fixed = (n: number, places: number) => qty(n, decimal({ places, grouping: false })).text;
/** A position as the readout writes it: x, y, and z in world units, to two places. */
const position = (p: { x: number; y: number; z: number }) => [p.x, p.y, p.z].map((v) => fixed(v, 2)).join(', ');
/** An angle in whole degrees. */
const degrees = (radians: number) => `${fixed(radians * RAD_TO_DEG, 0)}°`;

interface ReadoutProps {
  scene: RoomScene;
  /** The box to read, or `null` for none. */
  id: NodeId | null;
  camera: Camera3d;
}

/**
 * The selected box and where its `Pose3` puts it, as the scene stores it, and the camera's turn and tilt. It renders
 * again on every change to the scene, so a move shows here when it commits.
 */
export function Readout({ scene, id, camera }: ReadoutProps) {
  useSyncExternalStore(scene.subscribe, scene.getVersion, scene.getVersion);
  const node = id === null ? undefined : scene.get(id);
  return (
    <StatRow
      className="room-readout"
      aria-label="Readout"
      stats={[
        { label: 'Box', value: node ? node.data.name : 'None' },
        { label: 'Position', value: node ? position(node.pose.position) : 'None' },
        // Last: it changes on every frame of an orbit.
        { label: 'Camera', value: `${degrees(camera.yaw)}, ${degrees(camera.pitch)}` },
      ]}
    />
  );
}
