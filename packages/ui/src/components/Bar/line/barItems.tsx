import { compositeKey } from '@weasel-js/registry';
import { Fragment, isValidElement, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import { resolveIcon } from '../../Icon/resolveIcon';
import { shows } from '../../Field/fieldSemantics';
import { offTitle } from '../../Prefs/pane/offTitle';
import type { BarSide } from '../menus/barSide';
import { RunScope } from '../../Run';
import type { RunSpot } from '@weasel-js/geom';
import type { PrefOrder } from '@weasel-js/prefs';
import { BAR_IN, BAR_UNIT, barUnitKey, keyIn, orderUnits, type KeysOf, type UnitPlace } from '../reorder/barOrder';
import { BAR_ITEM, BAR_SPACER } from '../reorder/barMarks';
import { BarDivider, BarGroup, BarItem, BarSpacer, type BarAttrs, type BarDividerProps, type BarGroupProps, type BarItemProps } from './barParts';
import type { BarProps } from '../Bar';
import s from '../Bar.module.css';

/** One thing on a bar's line, keyed: a divider, a spacer, or a cell holding `content`. */
export interface LineItem {
  key: string;
  divider?: boolean;
  spacer?: boolean;
  /** A rule set across whichever line it lands on, kept where it was put. */
  rule?: boolean;
  content?: ReactNode;
  /** The container a reorder moves the item within, `''` at the top level. Set only where the bar marks its units. */
  in?: string;
  /** The item's key within `in`: a `Bar.Item` id's last segment, any other child's key whole. Set with `in`. */
  unit?: string;
  attrs?: BarAttrs;
}

const KEY_PREFIX = '$bar:';

export function barKey(kind: 'caller' | 'slot' | 'divider' | 'end' | 'lead' | 'more', ...parts: string[]): string {
  const first = parts[0];
  if (kind === 'caller' && first !== undefined && !first.startsWith(KEY_PREFIX)) return first;
  return KEY_PREFIX + compositeKey([kind, ...parts]);
}

type Pending = Omit<LineItem, 'key'> & { key?: string };

/** What one child puts on the line, and the unit it is, if it is one. */
interface Drawn {
  at?: UnitPlace;
  /** The container of the run it sets off, on a divider that says one. */
  of?: string;
  items: readonly Pending[];
}

/** A bar's child and its slot's path, with empty slots counted and nested collections scoped. */
interface Slotted {
  child: ReactNode;
  path: string;
}

function childIterable(child: ReactNode): child is Iterable<ReactNode> {
  return typeof child === 'object' && child !== null && typeof (child as Partial<Iterable<ReactNode>>)[Symbol.iterator] === 'function';
}

/** The direct children of a bar, fragments and iterables opened, each with its slot's path. */
export function flatChildren(children: ReactNode, prefix = '', out: Slotted[] = []): Slotted[] {
  const list: readonly ReactNode[] = childIterable(children) ? Array.from(children) : [children];
  const fragments = new Map<string, number>();
  list.forEach((child, i) => {
    const path = prefix + compositeKey([i]);
    if (childIterable(child)) flatChildren(child, path, out);
    else if (isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment) {
      const key = child.key;
      const occurrence = key === null ? 0 : (fragments.get(key) ?? 0);
      if (key !== null) fragments.set(key, occurrence + 1);
      flatChildren(child.props.children, key === null ? path : prefix + compositeKey([key, occurrence]), out);
    } else if (shows(child)) out.push({ child, path: barKey('slot', path) });
  });
  return out;
}

/**
 * A bar's children as the items of its line. A `Bar.Group` is one unit with a divider on each side, and an `end` one
 * has a spacer ahead of it; a `Bar.Item` carries its own key, container, and attributes. `mark` gives every keyed
 * unit its container's `keysOf` lists, or every keyed unit of one it gives no list for, a container, so a reorder can
 * move it. A keyless child is keyed by its slot, so a conditional child ahead of it
 * leaves it mounted; a key an earlier child already holds falls back to the slot, and is listed in `repeated`.
 * Units are drawn in `order`, whether or not they are marked: a group with its spacer and dividers, and every other
 * child in its place.
 */
export function lineItems(children: ReactNode, mark: boolean, order?: PrefOrder, keysOf: KeysOf = () => undefined): { items: LineItem[]; repeated: string[] } {
  const taken = new Set<string>();
  const repeated: string[] = [];
  const own = (key: string | null, path: string): string => {
    if (key === null) return path;
    if (!taken.has(key)) {
      taken.add(key);
      return barKey('caller', key);
    }
    repeated.push(key);
    return path;
  };
  // A key that fell back to the slot names no unit, so a reorder never writes it into an order.
  const unit = (key: string, wanted: string | null, container: string | undefined, path = false): UnitPlace | undefined =>
    (container !== undefined && wanted !== null && key === barKey('caller', wanted) ? { in: container, unit: path ? barUnitKey(wanted) : wanted } : undefined);
  // Marked only where it can move: a key its container's list leaves out keeps its place, as `orderUnits` keeps it.
  const movable = (at: UnitPlace | undefined): UnitPlace | undefined => {
    if (!mark || at === undefined) return undefined;
    const listed = keysOf(at.in);
    return listed === undefined || listed.includes(at.unit) ? at : undefined;
  };
  const drawn = flatChildren(children).map(({ child, path }): Drawn => {
    if (!isValidElement(child)) return { items: [{ key: path, content: child }] };
    if (child.type === BarDivider) return { of: (child.props as BarDividerProps).of, items: [{ divider: true }] };
    if (child.type === BarSpacer) return { items: [{ key: own(child.key, path), spacer: true }] };
    if (child.type === BarItem) {
      const p = child.props as BarItemProps;
      const key = own(p.id, path);
      const at = unit(key, p.id, p.in, true);
      return { at, items: [{ key, content: p.children, ...(p.rule ? { rule: true } : {}), ...(p.attrs ? { attrs: p.attrs } : {}), ...movable(at) }] };
    }
    const key = own(child.key, path);
    const at = unit(key, child.key, '');
    const item: Pending = { key, content: child, ...movable(at) };
    if (child.type !== BarGroup) return { at, items: [item] };
    const end = (child.props as BarGroupProps).end === true;
    return { at, items: [...(end ? [{ key: barKey('end', key), spacer: true }] : []), { divider: true }, item, { divider: true }] };
  });
  return { items: tidyDividers(orderUnits(drawn, order, keysOf).flatMap(({ items }) => items)), repeated };
}

/** `items` keyed, with no divider opening or closing the line, next to a spacer, or next to another. A divider is keyed by
 *  its neighbors, so a child joining elsewhere leaves its key, and its measured length, as they were. */
function tidyDividers(items: readonly Pending[]): LineItem[] {
  const gap = (item: { divider?: boolean; spacer?: boolean } | undefined): boolean => item === undefined || item.divider === true || item.spacer === true;
  const shown: LineItem[] = [];
  items.forEach((item, i) => {
    if (item.divider && (gap(shown.at(-1)) || gap(items[i + 1]))) return;
    shown.push({ ...item, key: item.divider ? barKey('divider', shown.at(-1)!.key, items[i + 1]!.key!) : item.key! });
  });
  while (shown.at(-1)?.divider) shown.pop();
  return shown;
}

/** `items` with a divider between every two neighbors, none beside a spacer. */
export function dividedItems(items: readonly LineItem[]): LineItem[] {
  return tidyDividers(items.flatMap((item, i): Pending[] => (i === 0 ? [item] : [{ divider: true }, item])));
}

/** `item` as drawn in the overflow menu, where a unit cannot be dragged. */
export const inBarMenu = (item: LineItem): LineItem => (item.in === undefined ? item : { ...item, in: undefined });

/** `items` split where the line ends after `kept` of them, with no divider left at the line's end or the rest's start. */
export function splitBarItems(items: readonly LineItem[], kept: number): { line: LineItem[]; rest: LineItem[] } {
  const line = items.slice(0, kept);
  while (line.at(-1)?.divider) line.pop();
  const rest = tidyDividers(items.slice(kept).filter((item) => !item.spacer));
  return { line, rest };
}

/** What a bar's line starts with: `label` for `lead: 'label'`, `icon` for `'icon'`, else nothing. Dimmed while the bar is off. */
export function barLead({ lead, label, icon, off }: Pick<BarProps, 'lead' | 'label' | 'icon' | 'off'>): ReactNode {
  const shown = lead === 'label' ? label : lead === 'icon' ? resolveIcon(icon) : undefined;
  return shows(shown) ? offTitle(shown, off === true) : null;
}

/** Where a drawn item sits along a curve: its class, the custom properties that place it, and how far it is clipped. */
export interface BarItemPlace {
  className: string;
  style: CSSProperties;
  clipped?: RunSpot['clipped'];
  /** The side its popovers and menus open on. */
  side?: BarSide;
}

/** An item as its element, a divider or rule set `across` the line when the line runs down; `place` sets it along a
 *  curve. Given `attach`, a cell is a slot its content's host is moved into, and else holds its content. */
export function drawBarItem(item: LineItem, across: boolean, { place, attach }: { place?: BarItemPlace; attach?: (key: string) => (slot: Element | null) => void } = {}): ReactElement {
  const own = (base: string | undefined): string | undefined => (place ? `${base} ${place.className}` : base);
  const orient = across ? 'horizontal' : 'vertical';
  if (item.divider) {
    return <span key={item.key} {...{ [BAR_ITEM]: item.key }} className={own(s.divider)} role="separator" aria-orientation={orient} style={place?.style} data-clipped={place?.clipped} />;
  }
  if (item.spacer) return <span key={item.key} {...{ [BAR_ITEM]: item.key, [BAR_SPACER]: '' }} className={own(s.spacer)} aria-hidden="true" style={place?.style} />;
  const content = item.rule ? <span className={s.rule} role="separator" aria-orientation={orient} />
    : attach ? null
    : place?.side ? <RunScope side={place.side}>{item.content}</RunScope> : item.content;
  return (
    <span key={item.key} ref={item.rule ? undefined : attach?.(item.key)} {...{ [BAR_ITEM]: item.key }} className={own(s.cell)} {...item.attrs} {...(item.in !== undefined ? { [BAR_IN]: item.in, [BAR_UNIT]: item.unit } : {})} style={place?.style} data-clipped={place?.clipped}>
      {content}
    </span>
  );
}

/**
 * The keys of every unit `items` mark in each container, in line order, those folded off the line included: a nested
 * unit counts as the key of the group or run of the container it sits in. Undefined for a container none is marked in,
 * as the buttons of an `actions` leaf, which are no line items.
 */
export function unitKeysOf(items: readonly LineItem[]): KeysOf {
  return (container) => {
    const keys: string[] = [];
    for (const item of items) {
      const key = item.in === undefined || item.unit === undefined ? null : keyIn(container, item.in, item.unit);
      if (key !== null && !keys.includes(key)) keys.push(key);
    }
    return keys.length === 0 ? undefined : keys;
  };
}
