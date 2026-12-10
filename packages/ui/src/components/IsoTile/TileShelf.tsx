import type { ReactElement } from 'react';
import { IsoTile } from './IsoTile';
import { TileOutlines } from './TileOutlines';
import { shelfLayoutFor, type TileShelfGroup } from './tileShelfLayout';
import { useTrace } from './useTrace';
import s from './TileShelf.module.css';

const LABEL = 13;
/** An average glyph of the label's 10px font, so a group makes room for a label wider than its tiles. */
const LABEL_CHAR = 6;
/** Room above the tiles for a marked tile's dot. */
const DOT = 6;

/** Props for `<TileShelf>`. */
export interface TileShelfProps {
  /** Laid left to right, each group's items in order, its label centered under them. */
  groups: readonly TileShelfGroup[];
  /** The key traced, when the caller holds it (to share one trace across charts). Not given, the shelf keeps its own. */
  traced?: string | null;
  /** Hears the traced key change: a tile's key as it is hovered or focused, `null` once neither. */
  onTrace?: (key: string | null) => void;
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
  groups, traced: tracedGiven, onTrace, onPick, 'aria-label': label, className,
  tileWidth = 7, tileHeight = 26, gap = 2, groupGap = 14, depth = 6,
}: TileShelfProps): ReactElement {
  const { traced, hover, focus } = useTrace(tracedGiven, onTrace);
  const layout = shelfLayoutFor(groups, { tileWidth, gap, groupGap, depth, charWidth: LABEL_CHAR });
  const base = DOT + depth + tileHeight;
  const top = base - tileHeight;
  const tracedTiles = traced === null ? [] : layout.groups.flatMap((g) => g.tiles).filter((t) => t.item.key === traced);
  const classes = [s.shelf, tracedTiles.length ? s.tracing : '', className].filter(Boolean).join(' ');
  return (
    <svg className={classes} viewBox={`0 0 ${layout.width} ${base + LABEL}`} width={layout.width} role={onPick ? 'group' : 'img'} aria-label={label}>
      <line className={s.board} x1={0} x2={layout.width} y1={base} y2={base} />
      {layout.groups.map(({ group, tiles, labelX }) => (
        <g key={group.key} className={s.group} data-traced={tiles.some((t) => t.item.key === traced) ? '' : undefined}>
          {tiles.map(({ item, x }, i) => (
            <IsoTile key={`${i}-${item.key}`} x={x} y={top} width={tileWidth} height={tileHeight} depth={depth}
              tone={item.tone} title={item.title} name={item.title ?? item.key} traced={item.key === traced}
              onPointerEnter={() => hover(item.key)} onPointerLeave={() => hover(null)}
              onFocus={() => focus(item.key)} onBlur={() => focus(null)}
              onClick={onPick ? () => onPick(item.key) : undefined}>
              {item.marked && <circle className={s.dot} cx={x + depth + tileWidth / 2} cy={top - depth - 3.5} r={1.8} />}
            </IsoTile>
          ))}
          <text className={s.label} x={labelX} y={base + LABEL - 2}>{group.label}</text>
        </g>
      ))}
      <TileOutlines at={tracedTiles.map(({ x }) => ({ x, y: top }))} width={tileWidth} height={tileHeight} depth={depth} />
    </svg>
  );
}
