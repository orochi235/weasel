import type { PlaneMap } from 'core/viewport/parallax';
import type { FramedRect as Bounds } from '@weasel-js/geom';

/**
 * What a behavior needs to take a pose between the frame a node stores it in
 * and world. A node under a container whose pose is a frame stores its pose
 * in that frame, so a stored pose and a world pose are different values
 * there. Under `IDENTITY_POSE_COMPOSITION`, stored and world poses are
 * equal. Layer conversion still accounts for each layer’s parallax plane.
 */
export interface GestureFrames<TPose> {
  /** `id`'s pose in world, as the scene shows it now: the gesture's preview
   *  once one is published. */
  world(id: string): TPose;
  /** `pose`, as `id` stores it, in world. */
  toWorld(id: string, pose: TPose): TPose;
  /** `worldPose` as `id` stores it: what a pose op or a preview takes.
   *  `null` when `id`'s frame is singular and no stored pose shows
   *  `worldPose`; a behavior refuses its commit then. */
  toLocal(id: string, worldPose: TPose): TPose | null;
  /** `worldPose` as a child of `parentId` stores it, `null` for the top of
   *  the tree: what a node reparented there is posed with. `null` as
   *  `toLocal` is. */
  toLocalUnder(parentId: string | null, worldPose: TPose): TPose | null;
  /** How the world the gesture edits in maps into the world `layer`'s nodes
   *  are stored in, read now. Null when they are the same world. */
  planeOf(layer: string): PlaneMap | null;
  /** `worldPose`, given in the world `from`'s nodes are stored in, in the world `to`'s are: the same place on
   *  screen where the two layers sit on different parallax planes. A `null` layer is the world the gesture edits in. */
  acrossLayers(id: string, worldPose: TPose, from: string | null, to: string | null): TPose;
  /** The axis-aligned box `id` covers drawn at `worldPose`: its stroke
   *  included unless the canvas opted out. What a snap that lines boxes up
   *  measures, so it agrees with the selection chrome. */
  drawnBounds?(id: string, worldPose: TPose): Bounds;
}
