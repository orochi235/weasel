import { useSyncExternalStore } from 'react';
import { documentPose, effectivePose, type NodeId, type RectPose, type Scene } from '@weasel-js/core';
import { StatRow } from '@weasel-js/ui/components/StatRow';
import type { StoatLayer, StoatData } from '../40-export/model';

/** A pose's corner as the readout writes it, in the frame the node's pose is stored in. */
const corner = (pose: RectPose | undefined): string => (pose ? `${Math.round(pose.x)}, ${Math.round(pose.y)}` : 'None');

interface PoseReadoutProps {
  scene: Scene<StoatData, StoatLayer>;
  /** The node to read, or `null` for none. */
  id: NodeId | null;
}

/**
 * Where the document holds a node, and where it is drawn. It renders again on every change to the scene, and on every
 * frame something shows through the overrides, which change the drawing and never the scene's version.
 */
// --8<-- [start:pose-readout]
export function PoseReadout({ scene, id }: PoseReadoutProps) {
  useSyncExternalStore(scene.subscribe, scene.getVersion, scene.getVersion);
  useSyncExternalStore(scene.overrides.subscribe, scene.overrides.getGeneration, scene.overrides.getGeneration);
  const node = id === null ? undefined : scene.get(id);
  return (
    <StatRow
      className="scene-motion-readout"
      aria-label="Readout"
      stats={[
        { label: 'Committed', value: corner(node && documentPose(scene, node)) },
        // Last: it changes on every frame of a move.
        { label: 'Shown', value: corner(node && effectivePose(scene, node)) },
      ]}
    />
  );
}
// --8<-- [end:pose-readout]
