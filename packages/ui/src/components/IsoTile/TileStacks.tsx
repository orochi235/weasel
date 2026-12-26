import { useRef, type ReactElement } from 'react';
import { labelRowFor, useTextMetrics } from '../../useTextWidths';
import type { TileItem } from './IsoTile';
import { topFaceOf } from './isoGeometry';
import { TileOutlines } from './TileOutlines';
import { stacksLayoutFor, ticksFor } from './tileStacksLayout';
import { TracedTile } from './TracedTile';
import { useTrace, type TileTraceProps } from './useTrace';
import s from './TileStacks.module.css';

/** Props for `<TileStacks>`. */
export interface TileStacksProps extends TileTraceProps {
  /** One stack per column along the axis, each listed bottom to top. A key may stand in several columns. */
  columns: readonly (readonly TileItem[])[];
  /** How many columns the axis runs to, leaving room for more. Default, and never less than, `columns.length`. */
  span?: number;
  /** The column numbers (from 1) labeled under the axis; one past `span` is left out. Default: 1 and every fifth. */
  ticks?: readonly number[];
  /** Whether a column with no tiles shows a patch on the ground where its stack would stand. Default `true`. */
  showEmpty?: boolean;
  /** An empty column's hover text, given its number. */
  emptyTitle?: (column: number) => string;
  /** A label after the last column: what is still to come, say. */
  trailing?: string;
  /** The room the trailing label takes. Default 120. */
  trailingWidth?: number;
  /** Given, tiles show a pointer cursor, a click passes the tile's key, and each tile is a button named by its
   *  `title` (its key without one) that takes focus (tracing its key) and answers Enter and Space. The chart is then
   *  a group, not an image. */
  onPick?: (key: string) => void;
  'aria-label': string;
  className?: string;
  /** The distance between columns. Default 38. */
  pitch?: number;
  /** Default 28. */
  tileWidth?: number;
  /** Default 7. */
  tileHeight?: number;
  /** How far a tile's top and side recede. Default 8. */
  depth?: number;
}

/**
 * Columns of isometric tiles stacked along an axis, with column numbers under it: a count per column where every unit
 * is an item that can be hovered, traced across charts, and picked. While a key is traced, every tile carrying it
 * keeps its color, outlined above its neighbors, and the rest fade to `--tile-faded`.
 */
export function TileStacks({
  columns, span: spanGiven, ticks, showEmpty = true, emptyTitle, trailing, trailingWidth = 120, trace: shared, traced: tracedGiven, onTrace, onPick,
  'aria-label': label, className, pitch = 38, tileWidth = 28, tileHeight = 7, depth = 8,
}: TileStacksProps): ReactElement {
  const { trace, traced } = useTrace({ trace: shared, traced: tracedGiven, onTrace });
  const span = Math.max(columns.length, spanGiven ?? 0);
  const tickList = ticksFor(span, ticks);
  const root = useRef<SVGSVGElement>(null);
  const measured = useTextMetrics(root, [
    ...tickList.map((t) => ({ id: t, text: String(t) })),
    ...(trailing ? [{ id: 'trailing', text: trailing }] : []),
  ]);
  // The tick row grows with the ticks' font, so a larger theme font stays under the axis.
  const row = labelRowFor(Math.max(0, ...measured.fontSizes.slice(0, tickList.length)));
  const layout = stacksLayoutFor(columns, span, {
    pitch, tileWidth, tileHeight, depth, trailingWidth: trailing ? trailingWidth : 0, axis: row.height,
  });
  const tracedTiles = traced === null ? [] : layout.tiles.filter((t) => t.item.key === traced);
  const tracing = tracedTiles.length > 0;
  const classes = [s.chart, tracing ? s.tracing : '', className].filter(Boolean).join(' ');
  return (
    <svg ref={root} className={classes} viewBox={`0 0 ${layout.width} ${layout.height}`} width={layout.width} role={onPick ? 'group' : 'img'} aria-label={label}>
      <line className={s.base} x1={0} x2={layout.axisEnd} y1={layout.base} y2={layout.base} />
      {tickList.map((t) => <text key={t} className={s.tick} x={layout.tickX(t)} y={layout.base + row.baseline}>{t}</text>)}
      {showEmpty && layout.empties.map(({ column, x }) => (
        <polygon key={`empty-${column}`} className={s.empty} points={topFaceOf({ x, y: layout.base, width: tileWidth, height: 0, depth })}>
          {emptyTitle && <title>{emptyTitle(column)}</title>}
        </polygon>
      ))}
      {layout.tiles.map(({ item, key, x, y }) => (
        <TracedTile key={key} x={x} y={y} width={tileWidth} height={tileHeight} depth={depth}
          item={item} trace={trace} traced={traced} onPick={onPick} />
      ))}
      <TileOutlines at={tracedTiles} width={tileWidth} height={tileHeight} depth={depth} />
      {trailing && <text className={s.trailing} x={layout.trailingX} y={layout.base - 2}>{trailing}</text>}
    </svg>
  );
}
