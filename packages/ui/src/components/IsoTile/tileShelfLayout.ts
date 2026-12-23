import { repeatKeys } from '../../repeatKeys';
import type { TileItem } from './IsoTile';

/** One tile on a shelf: a `TileItem` that may carry a dot above it. */
export interface TileShelfItem extends TileItem {
  /** Draws a dot above the tile. */
  marked?: boolean;
}

/** A labeled run of tiles standing together on a shelf. */
export interface TileShelfGroup {
  key: string;
  label: string;
  items: readonly TileShelfItem[];
}

/** The sizes a shelf is drawn at, in SVG units. */
export interface TileShelfSizes {
  tileWidth: number;
  gap: number;
  groupGap: number;
  depth: number;
  /** A label's width per character, an estimate: the layout runs before any text is drawn. */
  charWidth: number;
}

/** Each group's tiles along the shelf with their React key and x, the group's label x, and the shelf's width. A group takes the
 *  room of its tiles or its label, whichever is wider, its tiles and label centered in it. */
export function shelfLayoutFor(groups: readonly TileShelfGroup[], { tileWidth, gap, groupGap, depth, charWidth }: TileShelfSizes) {
  let x = 0;
  const placed = groups.map((group) => {
    const reach = group.items.length ? group.items.length * (tileWidth + gap) - gap + depth : 0;
    const room = Math.max(reach, group.label.length * charWidth);
    const first = x + (room - reach) / 2;
    const keys = repeatKeys(group.items, (item) => item.key);
    const tiles = group.items.map((item, i) => ({ item, key: keys[i]!, x: first + i * (tileWidth + gap) }));
    const labelX = x + room / 2;
    x += room + groupGap;
    return { group, tiles, labelX };
  });
  return { groups: placed, width: Math.max(0, x - groupGap) };
}
