import { isValidElement, useMemo, type ReactNode } from 'react';
import type { PrefGroup } from '@weasel-js/prefs';
import type { WalkCtx } from '../row/PrefsRow';
import type { PrefDrop } from '../drag/drop';
import { selectionAttrs, type SelectionRoot } from '../schemaReads/selection';
import { MotifFrame } from '../../MotifFrame';
import { withDrop } from '../drag/drop';
import { FORM_FRAMES, headingInline } from '../frames';
import { groupHeading } from '../pane/groupHeading';
import { offAttrs } from '../pane/offTitle';
import { useDropMotion } from '../drag/dropMotion';
import { formAttrs, useDropFrame } from '../drag/dropTarget';
import { HiddenBadge, marksHidden } from '../schemaReads/hidden';
import { paneChildren } from '../pane/PrefsPane';
import s from '../Prefs.module.css';

/** The columns and list layouts: every group drawn at once, a column each or one under another. */
export function FlatLayout(props: {
  root: PrefGroup | null;
  /** Everything the rows read but the drop, which the layout settles. */
  ctx: WalkCtx;
  drop?: PrefDrop | null;
  list: boolean;
  /** The list layout's `rowsAcross={2}`. */
  across: boolean;
  selection: SelectionRoot;
  filterField: ReactNode;
  noMatches: ReactNode;
  className?: string;
}) {
  const { root, list, selection } = props;
  const drop = useDropFrame(selection.ref, props.drop, root, '');
  useDropMotion(selection.ref, props.drop !== undefined, drop, root, '');
  const drawn = useMemo(() => (root !== null && drop ? withDrop(root, drop) : root), [root, drop]);
  const ctx: WalkCtx = { ...props.ctx, drop };
  const depth = list ? 1 : 0;
  const children = drawn === null ? [] : paneChildren(ctx, Object.entries(drawn.children), '', depth, (key, child, path) => (
    <GroupBody key={key} ctx={ctx} group={child} path={path} depth={depth} />
  ));
  return (
    <div className={[s.columnsLayout, props.className].filter(Boolean).join(' ')} data-across={props.across ? 2 : undefined}
      {...formAttrs(drop, props.drop != null)} {...selection}>
      {props.filterField}
      {drawn === null ? props.noMatches : list ? (
        <div className={s.rows}>{children}</div>
      ) : (
        // A column per top-level child; a run of tabs shares one.
        <div className={s.columns} data-pref-scroll="">
          {children.map((child, i) => <div key={columnKey(child, i)} className={s.column}>{child}</div>)}
        </div>
      )}
    </div>
  );
}

/** A column's key: its child's, so a column appearing before another does not remount it. */
const columnKey = (child: ReactNode, i: number): string | number =>
  (isValidElement(child) && child.key !== null ? child.key : i);

function GroupBody({ ctx, group, path, depth }: {
  ctx: WalkCtx;
  group: PrefGroup;
  path: string;
  depth: number;
}) {
  const marked = marksHidden(ctx.hidden, path);
  const head = groupHeading(ctx, group, path);
  const named = group.name !== '';
  return (
    <MotifFrame
      kind={depth === 0 ? 'group' : 'subpanel'}
      motif={group.motif}
      fallback={depth === 0 ? FORM_FRAMES.column : FORM_FRAMES.nested}
      // The title dims and the frame keeps `data-disabled`, but no `disabled`: its scope would disable a switch row in the body. Each row disables itself.
      title={named ? head.name : undefined}
      inline={named ? headingInline(marked, head.control) : undefined}
      note={group.description || undefined}
      level={3}
      className={depth === 0 ? s.panel : s.subpanel}
      attrs={{ ...selectionAttrs(path, ctx), ...offAttrs(head.off) }}
    >
      {!named && marked && <HiddenBadge lead />}
      {!named && head.control && <div className={s.tabReset}>{head.control}</div>}
      <div className={s.rows}>
        {paneChildren(ctx, head.entries, path, depth + 1, (key, child, childPath) => (
          <GroupBody key={key} ctx={ctx} group={child} path={childPath} depth={depth + 1} />
        ))}
      </div>
    </MotifFrame>
  );
}
