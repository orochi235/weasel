import { useMemo } from 'react';
import { isPrefLeaf, isPrefSection, type PrefGroup } from '@weasel-js/prefs';
import { Badge, type LeafRenderer, PrefsForm } from '@weasel-js/ui';
import { sharedLeafKeys, type SchemaNode, type SchemaRoot } from '@weasel-js/prefs/edit';
import s from '../PrefSchemaEditor.module.css';

/** How wide each kind of ghost is drawn. */
export const GHOST_WIDTH = { page: 176, node: 300 } as const;

const ignore = () => {};

/** Whether `node` is drawn as an entry in the form's rail. */
export function nodeIsPage(node: SchemaNode, topLevel: boolean): boolean {
  return !isPrefLeaf(node) && !isPrefSection(node) && (node.as === 'page' || (node.as === undefined && topLevel));
}

/**
 * A dragged node near enough to how the form will draw it: a leaf as its row, a page as a rail entry, and any
 * other group as its tab, box, or heading, emptied, since what it holds comes along unseen.
 */
export function NodeGhost({ node, topLevel = false, renderers, over, value }: {
  node: SchemaNode;
  /** The node sits, or will sit, directly under a root that holds pages, where a group with no `as` is one. */
  topLevel?: boolean;
  renderers?: Record<string, LeafRenderer>;
  /** The schema a pointer names its setting in, which the ghost of one is drawn as. */
  over?: SchemaRoot;
  value?: unknown;
}) {
  // A schema with two leaves on one key throws where it is read, and is open here to be repaired.
  const readable = useMemo(() => (over && sharedLeafKeys(over).size === 0 ? over : undefined), [over]);
  if (nodeIsPage(node, topLevel) || (isPrefLeaf(node) && sharedLeafKeys(node).size > 0)) return <div className={s.ghostPage}>{node.name}</div>;
  const drawn = isPrefLeaf(node)
    ? node
    // A section is drawn as the group it would be; the form's list has no pages, so a bare group is a heading.
    : ({ name: node.name, description: node.description, as: node.as, children: {} } as PrefGroup);
  return (
    <div className={s.ghostNode}>
      <PrefsForm layout="list" schema={{ name: '', children: { ghost: drawn } }} values={value === undefined ? {} : { ghost: value }} onChange={ignore}
        renderers={renderers} showEmpty showHidden over={readable} />
    </div>
  );
}

/** A drag's ghost: the one node it draws, and on its corner how many it carries when that is more. */
export function DraggedNodes({ node, topLevel, count, renderers, over }: {
  node: SchemaNode;
  topLevel: boolean;
  count: number;
  renderers?: Record<string, LeafRenderer>;
  over?: SchemaRoot;
}) {
  return (
    <>
      <NodeGhost node={node} topLevel={topLevel} renderers={renderers} over={over} />
      {count > 1 && <Badge size="xs" className={s.ghostCount}>{count}</Badge>}
    </>
  );
}
