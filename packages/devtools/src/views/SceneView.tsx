/** The Scene tab: a root's node tree beside the node picked in it. */
import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactElement } from 'react';
import type { DevtoolsNodeSummary } from '../protocol';
import { Tree, type TreeNode } from '@weasel-js/ui/components/Tree';
import type { DevtoolsViewProps } from '../tabs';
import { NodeDetail } from './NodeDetail';
import { REREAD_MS, usePoll } from '../hooks';
import { isBranch } from './sceneTreeReader';
import { useSceneTree } from './useSceneTree';
import s from './SceneView.module.css';

function flags(row: DevtoolsNodeSummary): string[] {
  return [row.hidden && 'hidden', row.locked && 'locked', !row.pickable && 'unpickable'].filter(
    (f): f is string => typeof f === 'string',
  );
}

function RowFacts({ row }: { row: DevtoolsNodeSummary }): ReactElement {
  return (
    <span className={s.facts}>
      <span className={s.kind}>{row.kind}</span>
      <span className={s.layer}>{row.layer}</span>
      {row.kind === 'group' && <span className={s.count}>{row.childCount}</span>}
      {flags(row).map((f) => <span key={f} className={s.flag}>{f}</span>)}
    </span>
  );
}

/** `seen` keeps a node to its first place in the walk: levels reload one at a time, so for a moment two can name each other. */
function toNodes(
  levels: ReadonlyMap<string, readonly DevtoolsNodeSummary[]>,
  parent: string,
  seen: Set<string> = new Set(),
): TreeNode[] {
  const rows = (levels.get(parent) ?? []).filter((row) => !seen.has(row.id));
  for (const row of rows) seen.add(row.id);
  return rows.map((row) => ({
    id: row.id,
    textValue: row.id,
    label: <span data-node-id={row.id}>{row.id}</span>,
    trailing: <RowFacts row={row} />,
    muted: row.hidden,
    ...(isBranch(row) ? { children: toNodes(levels, row.id, seen) } : {}),
  }));
}

export function SceneView({ client, rootId }: DevtoolsViewProps): ReactElement {
  const tree = useSceneTree(client, rootId);
  usePoll(tree.retry, REREAD_MS, tree.failing);
  const [selected, setSelected] = useState<string | null>(null);
  const hovered = useRef<string | null>(null);

  const treePane = useRef<HTMLDivElement>(null);
  const highlight = useCallback((id: string | null): void => {
    if (hovered.current === id) return;
    hovered.current = id;
    client.request(rootId, { type: 'highlight', ids: id ? [id] : [] }).catch(() => {});
  }, [client, rootId]);
  // A tab switched from the keyboard unmounts the tree under a resting pointer, and no pointerleave follows.
  useEffect(() => () => {
    highlight(null);
  }, [highlight]);
  useEffect(() => {
    const id = hovered.current;
    if (id !== null && !Array.from(treePane.current?.querySelectorAll('[data-node-id]') ?? [])
      .some((label) => label.getAttribute('data-node-id') === id)) highlight(null);
  }, [tree.levels, tree.expanded, highlight]);
  const onPointerOver = (e: PointerEvent<HTMLDivElement>): void => {
    const target = e.target as Element;
    // An item wraps its open branch's rows too, so only its own row box, its first child, counts as the node.
    const box = target.closest('[role="treeitem"]')?.firstElementChild;
    const label = box?.contains(target) ? box.querySelector('[data-node-id]') : null;
    highlight(label?.getAttribute('data-node-id') ?? null);
  };

  return (
    <div className={s.split}>
      <div ref={treePane} className={s.treePane} data-pane="tree" onPointerOver={onPointerOver} onPointerLeave={() => highlight(null)}>
        {tree.branchErrors.map((message) => <p key={message} className={s.note} role="alert">{message}</p>)}
        <Tree
          aria-label="Scene nodes"
          nodes={toNodes(tree.levels, '')}
          empty={<p className={s.note}>{tree.error ?? (tree.levels.has('') ? 'The scene is empty.' : 'Loading scene…')}</p>}
          expandedIds={tree.expanded}
          onExpandedChange={tree.setExpanded}
          selectionMode="single" pressFolds={false}
          selectedIds={selected ? [selected] : []}
          onSelectionChange={(ids) => setSelected(ids.values().next().value ?? null)}
        />
      </div>
      <div className={s.detailPane} data-pane="detail">
        {selected
          ? <NodeDetail key={selected} client={client} rootId={rootId} nodeId={selected} onPick={setSelected} />
          : <p className={s.note}>Pick a node to see its pose and data.</p>}
      </div>
    </div>
  );
}
