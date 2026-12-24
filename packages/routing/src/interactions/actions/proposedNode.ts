import type { ProposedNodeFields } from '../../index';

/**
 * A node a gesture would add, shown while it runs. It is never in the scene: nothing picks, selects, saves or
 * undoes it. A scene's `AddNodeSpec` that names its id is one, and its other fields (`hidden`, `clipFromPose`,
 * `copiesFromPose`, …), which `ProposedNodeFields` declares, are drawn as a stored node's are.
 */
export interface ProposedNode extends ProposedNodeFields {
  /** Unique among what is proposed. Once the scene holds a node of this id that node is what shows, so an id the
   *  commit reuses is never drawn twice. */
  readonly id: string;
  readonly kind: 'mark' | 'group';
  /** The scene layer it draws on. */
  readonly layer: string;
  /** What it would go under: a node in the scene, or another proposed one. Absent or null, the top of the tree. */
  readonly parent?: string | null;
  /** Its place among `parent`'s children, as `Scene.add` reads it: each proposed node goes in, in turn, over the
   *  children the parent has and those proposed before it. Absent, above them all. */
  readonly index?: number;
  /** In `parent`'s frame, as it would be stored; whatever pose type the scene has. */
  readonly pose: unknown;
  readonly data: unknown;
}
