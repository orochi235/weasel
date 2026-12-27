import type { AriaRole, FocusEvent, KeyboardEvent, MouseEvent, PointerEvent, ReactNode } from 'react';
import { drawsNothing } from '../../drawsNothing';
import type { DropMark } from '../../dropTarget';
import type { FocusHoldAttrs } from '../Disabled/controlHold';
import s from './Tree.module.css';
import { TreeRowLead, TreeRowLink } from './TreeRowLead';
import { TreeRowControls } from './TreeRowControls';
import type { TreeNode } from './treeTypes';

/** One row as `Tree` has worked it out: its place, its state, and its handlers. */
export interface TreeRowProps {
  node: TreeNode;
  /**
   * The tree is a treegrid: the row's box is the row, and the div around it is no part of the structure. A div, since
   * a list's `li` can't take a treegrid's roles.
   */
  grid: boolean;
  level: number;
  setSize: number;
  posInSet: number;
  open: boolean;
  /** Unset in a tree that does not select. */
  selected: boolean | undefined;
  tabStop: boolean;
  /** The whole tree's hold, as each row carries it. */
  hold: FocusHoldAttrs;
  labelId: string;
  foldBy: 'twisty' | 'leading';
  drop: DropMark['where'] | undefined;
  dragging: boolean;
  /** The tree drags its rows, so a row is no native drag source. */
  drags: boolean;
  rowRef(el: HTMLElement | null): void;
  onKeyDown(e: KeyboardEvent<HTMLElement>): void;
  onFocus(e: FocusEvent<HTMLElement>): void;
  onBlur(e: FocusEvent<HTMLElement>): void;
  onPress(e: MouseEvent<HTMLElement>): void;
  /** A click on the fold mark; `all` folds every branch with this one. */
  onToggle(all: boolean): void;
  onPointerDown(e: PointerEvent<HTMLElement>): void;
  onPointerEnter?(e: PointerEvent<HTMLElement>): void;
  onPointerLeave?(): void;
  onContextMenu?(e: MouseEvent<HTMLElement>): void;
  /** The open branch's rows. */
  children?: ReactNode;
}

/** One node's `li`, its row, and under it the rows of its open branch. */
export function TreeRow(p: TreeRowProps) {
  const { node, grid } = p;
  const branch = !!node.children;
  const disabled = node.disabled || p.hold['aria-disabled'];
  const trailingId = drawsNothing(node.trailing) ? undefined : `${p.labelId}-t`;
  const row = {
    ref: p.rowRef,
    role: (grid ? 'row' : 'treeitem') as AriaRole,
    'aria-level': p.level,
    'aria-setsize': p.setSize,
    'aria-posinset': p.posInSet,
    'aria-expanded': branch ? p.open : undefined,
    'aria-selected': p.selected,
    'aria-disabled': node.disabled || undefined,
    'aria-current': node.current ? ('true' as const) : undefined,
    'aria-labelledby': trailingId ? `${p.labelId} ${trailingId}` : p.labelId,
    'aria-description': typeof node.tooltip === 'string' && node.tooltip ? node.tooltip : undefined,
    ...p.hold,
    tabIndex: p.tabStop ? 0 : -1,
    onKeyDown: p.onKeyDown,
    onFocus: p.onFocus,
    onBlur: p.onBlur,
  };
  const lead = (
    <>
      <TreeRowLead foldBy={p.foldBy} branch={branch} open={p.open} leading={node.leading} onToggle={p.onToggle} />
      <span id={p.labelId} className={s.label}>{node.label}</span>
      {trailingId && <span id={trailingId} className={s.trailing}>{node.trailing}</span>}
    </>
  );
  const pointer = {
    onPointerEnter: p.onPointerEnter,
    onPointerLeave: p.onPointerLeave,
    onPointerDown: p.onPointerDown,
    onContextMenu: p.onContextMenu,
  };
  // A menu asked for by keyboard is asked for at the focused element, which in a plain tree is the item around the row.
  const onItemMenu = p.onContextMenu && ((e: MouseEvent<HTMLElement>) => { if (e.target === e.currentTarget) p.onContextMenu?.(e); });
  const linked = node.href != null;
  const link = { href: disabled ? undefined : node.href, draggable: p.drags ? false : undefined, onPress: p.onPress };
  const Item = grid ? 'div' : 'li';
  return (
    <Item
      {...(grid ? { role: 'none' } : { ...row, onContextMenu: onItemMenu })}
      className={[s.item, node.className].filter(Boolean).join(' ')}
      data-tree-id={node.id}
      data-branch={branch ? '' : undefined}
      data-muted={node.muted ? 'true' : undefined}
      data-drop={p.drop}
      data-dragging={p.dragging ? 'true' : undefined}
    >
      {grid ? (
        // A click on the link is the link's to report: the row's own handler takes it for one on a control.
        <div {...row} {...pointer} className={s.row} onClick={p.onPress}>
          <div role="gridcell" className={s.cell}>
            {linked ? <TreeRowLink {...link} className={s.link}>{lead}</TreeRowLink> : lead}
          </div>
          <TreeRowControls disabled={!!node.disabled}>{node.controls}</TreeRowControls>
        </div>
      ) : linked ? (
        <TreeRowLink {...link} {...pointer} className={s.row}>{lead}</TreeRowLink>
      ) : (
        <div {...pointer} className={s.row} onClick={p.onPress}>{lead}</div>
      )}
      {p.children}
    </Item>
  );
}
