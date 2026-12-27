import { type KeyboardEvent, useState } from 'react';
import { holdScope, useControlAccess } from '../Disabled';
import { useControlHold } from '../Disabled/controlHold';
import { dlog } from '../../dlog';
import type { TreeDropTarget } from '../../dropTarget';
import { Tree } from '../Tree';
import s from './LayerList.module.css';
import type { LayerListItem, LayerListProps, LayerMove } from './layerListProps';
import { layerNodes } from './layerNodes';
import { ancestorIds, branchIds, collectCollapsed, crossesWall, findLayer, moveOf, underLock } from './layerTree';
import { canRename, type RenameSession, type Renaming } from './RowParts';
export type { LayerListItem, LayerListProps, LayerMove };
export { moveLayers } from './layerTree';

/**
 * An ordered, drag-reorderable tree of layers — a document's objects, a lab's
 * canvases. A `Tree` whose rows carry a layer's toggles: selection,
 * visibility, locking, renaming, removal and an add palette are each on when
 * their handler is given. With any toggle, or with renaming, the tree is a
 * treegrid, its toggles reached from a row with Right (see `Tree`), and a
 * rename field sits in a gridcell rather than inside a treeitem.
 */
export function LayerList(props: LayerListProps) {
  return holdScope(props, <HeldLayerList {...props} />);
}

function HeldLayerList(props: LayerListProps) {
  const { items, collapsedIds, onCollapsedChange, title, addKinds, onAdd, empty, className } = props;
  // Only the user's own toggles are state; everything else reads the layer's
  // `defaultCollapsed`, so a layer added later starts the way it asks to.
  const [toggled, setToggled] = useState<ReadonlyMap<string, boolean>>(new Map());
  const [session, setSession] = useState<RenameSession | null>(null);
  const collapsed = collapsedIds
    ? new Set(collapsedIds)
    : collectCollapsed(items, (item) => toggled.get(item.id) ?? item.defaultCollapsed === true);
  const branches = branchIds(items);
  const onExpandedChange = (open: Set<string>) => {
    const next = new Set(collapsed);
    const changed = new Map<string, boolean>();
    for (const id of branches) {
      const shut = !open.has(id);
      if (shut === collapsed.has(id)) continue;
      if (shut) next.add(id);
      else next.delete(id);
      changed.set(id, shut);
    }
    if (!collapsedIds) setToggled((prev) => new Map([...prev, ...changed]));
    onCollapsedChange?.([...next]);
  };

  const canDrop = (ids: readonly string[], target: TreeDropTarget) => {
    if (target.parentId !== null && underLock(items, target.parentId)) return false;
    if (crossesWall(items, ids, target)) return false;
    return props.canMove?.(moveOf(items, ids, target)) ?? true;
  };
  const onMove = (ids: string[], target: TreeDropTarget) => {
    const move = moveOf(items, ids, target);
    dlog('layer-list', 'onReorder', move);
    props.onReorder?.(move);
  };
  const access = useControlAccess();
  const held = access.state !== 'enabled';
  // A field that unmounts because its row stopped being renamable, or was folded away, never blurs, so its rename
  // closes here.
  const open = session ? findLayer(items, session.id) : undefined;
  const shut =
    !open || !canRename(props, open, underLock(items, open.id)) || ancestorIds(items, open.id).some((id) => collapsed.has(id));
  if (session && (held || shut)) setSession(null);
  const renaming: Renaming = {
    session,
    open: ({ id, label }) => setSession({ id, draft: label, opened: label, selection: { current: null } }),
    edit: (draft) => setSession((now) => now && { ...now, draft }),
    close: () => setSession(null),
  };
  const onRowKeyDown = (id: string, e: KeyboardEvent<HTMLElement>) => {
    const item = findLayer(items, id);
    if (e.key !== 'F2' || held || !item || !canRename(props, item, underLock(items, id))) return;
    e.preventDefault();
    renaming.open(item);
  };

  const palette = onAdd ? (addKinds ?? []) : [];
  const { onSelectionChange, onRowContextMenu } = props;
  return (
    <div className={className ? `${s.root} ${className}` : s.root} data-held={held ? access.state : undefined}>
      {(title !== undefined || palette.length > 0) && (
        <div className={s.head}>
          {title !== undefined && <h2 className={s.title}>{title}</h2>}
          <div className={s.palette}>
            {palette.map((kind) => <AddButton key={kind} kind={kind} onAdd={onAdd} />)}
          </div>
        </div>
      )}
      <Tree
        nodes={layerNodes(items, props, renaming)}
        aria-label={props['aria-label'] ?? title ?? 'Layers'}
        empty={empty ?? (palette.length > 0 ? 'No layers — add one above.' : 'No layers.')}
        expandedIds={branches.filter((id) => !collapsed.has(id))}
        onExpandedChange={onExpandedChange}
        pressFolds={false}
        selectionMode={onSelectionChange && props.selectedIds !== undefined ? 'multiple' : 'none'}
        selectedIds={props.selectedIds ?? []}
        onSelectionChange={(ids) => onSelectionChange?.([...ids])}
        onRowKeyDown={onRowKeyDown}
        // Disabled, nothing responds but focus; read-only rows still select, so the menu still opens.
        onRowContextMenu={access.state === 'disabled' ? undefined : onRowContextMenu}
        {...(props.onReorder ? { onMove, canDrop } : {})}
      />
    </div>
  );
}

/** One of the add palette's buttons, held as the list is. */
function AddButton({ kind, onAdd }: { kind: string; onAdd: LayerListProps['onAdd'] }) {
  const hold = useControlHold({});
  const held = hold.callbacks({ onAdd });
  return hold.wrap(
    <button
      type="button"
      className={s.add}
      aria-label={`Add ${kind}`}
      aria-describedby={hold.focus['aria-describedby']}
      {...hold.button(true)}
      onClick={() => {
        dlog('layer-list', 'onAdd', { kind, held: hold.refuses });
        held.onAdd?.(kind);
      }}
    >
      {kind}
    </button>,
  );
}
