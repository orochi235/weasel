import { useRef, type ReactElement } from 'react';
import { labelRowFor, useTextMetrics } from '../../useTextWidths';
import { TileOutlines } from './TileOutlines';
import { shelfLayoutFor, type TileShelfGroup } from './tileShelfLayout';
import { TracedTile } from './TracedTile';
import { useTrace, type TileTraceProps } from './useTrace';
import s from './TileShelf.module.css';

/** An average glyph of the label's 10px font, for a label that cannot be measured: drawn on a server, or hidden. */
const LABEL_CHAR = 6;
/** Room above the tiles for a marked tile's dot. */
const DOT = 6;

/** Props for `<TileShelf>`. */
export interface TileShelfProps extends TileTraceProps {
  /** Laid left to right, each group's items in order, its label centered under them. */
  groups: readonly TileShelfGroup[];
  /** Given, tiles show a pointer cursor, a click passes the tile's key, and each tile is a button named by its
   *  `title` (its key without one) that takes focus (tracing its key) and answers Enter and Space. The chart is then
   *  a group, not an image. */
  onPick?: (key: string) => void;
  'aria-label': string;
  className?: string;
  /** Default 7. */
  tileWidth?: number;
  /** Default 26. */
  tileHeight?: number;
  /** Between tiles in a group. Default 2. */
  gap?: number;
  /** Between groups. Default 14. */
  groupGap?: number;
  /** How far a tile's top and side recede. Default 6. */
  depth?: number;
}

/**
 * Isometric tiles standing on end along a shelf in labeled groups, each tile one item colored by its tone, with an
 * optional dot above it. While a key on the shelf is traced, its whole group keeps its colors, the other groups fade
 * to `--tile-faded`, and every tile carrying it is outlined above its neighbors.
 */
export function TileShelf({
  groups, trace: shared, traced: tracedGiven, onTrace, onPick, 'aria-label': label, className,
  tileWidth = 7, tileHeight = 26, gap = 2, groupGap = 14, depth = 6,
}: TileShelfProps): ReactElement {
  const { trace, traced } = useTrace({ trace: shared, traced: tracedGiven, onTrace });
  const root = useRef<SVGSVGElement>(null);
  const measured = useTextMetrics(root, groups.map((g) => ({ id: g.key, text: g.label })));
  const labelWidths = groups.map((g, i) => measured.widths[i] || g.label.length * LABEL_CHAR);
  // The label row grows with the labels' font, so a larger theme font stays under the board.
  const row = labelRowFor(Math.max(0, ...measured.fontSizes));
  const layout = shelfLayoutFor(groups, labelWidths, { tileWidth, gap, groupGap, depth });
  const base = DOT + depth + tileHeight;
  const top = base - tileHeight;
  const tracedTiles = traced === null ? [] : layout.groups.flatMap((g) => g.tiles).filter((t) => t.item.key === traced);
  const classes = [s.shelf, tracedTiles.length ? s.tracing : '', className].filter(Boolean).join(' ');
  return (
    <svg ref={root} className={classes} viewBox={`0 0 ${layout.width} ${base + row.height}`} width={layout.width} role={onPick ? 'group' : 'img'} aria-label={label}>
      <line className={s.board} x1={0} x2={layout.width} y1={base} y2={base} />
      {layout.groups.map(({ group, tiles, labelX }) => (
        <g key={group.key} className={s.group} data-traced={tiles.some((t) => t.item.key === traced) ? '' : undefined}>
          {tiles.map(({ item, key, x }) => (
            <TracedTile key={key} x={x} y={top} width={tileWidth} height={tileHeight} depth={depth}
              item={item} trace={trace} traced={traced} onPick={onPick}>
              {item.marked && <circle className={s.dot} cx={x + depth + tileWidth / 2} cy={top - depth - 3.5} r={1.8} />}
            </TracedTile>
          ))}
          <text className={s.label} x={labelX} y={base + row.baseline}>{group.label}</text>
        </g>
      ))}
      <TileOutlines at={tracedTiles.map(({ x }) => ({ x, y: top }))} width={tileWidth} height={tileHeight} depth={depth} />
    </svg>
  );
}
