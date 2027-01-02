import type { Path } from '@weasel-js/geom';
import type { DerivedDep, Node } from 'core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import { resolveDerivedPath } from 'core/scene/derived/derivedPath';
import { pathAsPainted } from 'core/scene/derived/depFrame';
import { inheritedPaintIn, type InheritedPaint } from 'core/scene/nodeFields/inheritedPaint';
import type { NodeMemoScope } from 'core/scene/nodeState/nodeMemo';

export interface SlotLookup<TPose> {
  at: (node: unknown) => TPose;
  frame: (pose: TPose, own: unknown) => TPose;
  /** The pose the node is shown at in its own frame: the box its override path is drawn in. */
  local: (node: unknown) => TPose;
  slot: string | NodeMemoScope;
  /** The path a pose override shows a node by, where it has one. */
  shown: (node: unknown) => Path | undefined;
  childrenOf: (id: NodeId) => readonly NodeId[];
  lookup: (id: NodeId) => DerivedDep<TPose> | undefined;
  /** Where a node's `'inherit'` paint is looked up. */
  scene: { get(id: NodeId): Node<unknown, string, TPose> | undefined };
  /** The scene read, whose painters outline each dependency. */
  source: object;
  layerVisible: (id: string) => boolean;
}

/** A class, not an object literal with a `get path()` — see `SceneDep` in
 *  `core/scene/posing/effectivePose.ts` for why. */
export class SlotDep<TPose> implements DerivedDep<TPose> {
  readonly node: Node<unknown, string, TPose>;
  readonly pose: TPose;

  constructor(posed: unknown, private readonly ctx: SlotLookup<TPose>) {
    this.node = posed as Node<unknown, string, TPose>;
    this.pose = ctx.at(posed);
  }

  get path(): Path | null {
    const shown = this.ctx.shown(this.node);
    if (shown !== undefined) return pathAsPainted(shown, this.ctx.local(this.node), this.pose);
    const path = resolveDerivedPath(
      this.node as never, this.ctx.lookup, this.ctx.childrenOf, this.ctx.slot, this.ctx.source,
    );
    return path && pathAsPainted(path, this.pose, this.ctx.frame(this.pose, this.ctx.local(this.node)));
  }

  get layerVisible(): boolean {
    return this.ctx.layerVisible(this.node.layer);
  }

  get inherited(): InheritedPaint | undefined {
    return inheritedPaintIn(this.ctx.scene, this.node);
  }

  get scene(): object {
    return this.ctx.source;
  }

  // Every pose this lookup answers is the painted one, so a child needs no rebase.
  get children(): readonly (DerivedDep<TPose> | undefined)[] {
    return this.ctx.childrenOf(this.node.id).map(this.ctx.lookup);
  }
}
