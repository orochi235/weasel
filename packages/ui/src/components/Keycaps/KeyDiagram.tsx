import { Children, isValidElement, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { after, getOwn } from '@weasel-js/registry';
import { keyLegendFromCode, type KeyLabels, type LegendStyle, type Platform } from '@weasel-js/gestures';
import type { ColorSource } from '@weasel-js/paint';
import { useTintColorCss } from '../appearance';
import { KeyBank } from './KeyBank';
import { KeyCap } from './Keycap';
import { useLegendPlatform } from './useLegendPlatform';
import { placeKeys, type KeyboardKey, type KeyboardLayout, type PlacedKey } from './keyboardLayout';
import s from './KeyDiagram.module.css';
import { inertWhen } from '../../inertWhen';

/** What a {@link KeyDiagram} marks a key with, as the action it fires. */
export interface KeyMark {
  /** Printed under the key: what it does. */
  caption?: string;
  /** Drawn under the key in place of the caption. */
  icon?: ReactNode;
  /** The color the key is tinted with, so keys that share one read as one control wherever they sit:
   *  an index into the theme's tint list, or a color source. */
  tint?: number | ColorSource;
  /** Drawn faded, as a key that does nothing right now. */
  dimmed?: boolean;
}

/** Props for {@link KeyDiagram}. */
export interface KeyDiagramProps {
  /** Where the keys sit and how they group. Without one, the keys in `keys` are drawn in a row,
   *  ungrouped. */
  layout?: KeyboardLayout;
  /** The keys to draw. With a layout, only the layout's keys these name are drawn, in their places and at
   *  the layout's widths, and the diagram shrinks to fit them; without, each is drawn in turn. A key's
   *  `label` replaces its legend either way. Defaults to every key the layout has. */
  keys?: readonly KeyboardKey[];
  /** Whose legends the keys print. Defaults to the layout's, then to the reader's. */
  platform?: Platform;
  /** Defaults to `'auto'`. */
  legend?: LegendStyle;
  /** Legends by `KeyboardEvent.code`, modifier name, or `KeyboardEvent.key`, replacing the tables'. */
  labels?: KeyLabels;
  /** Codes of the keys held down, which light up. `useHeldKeys` reads them off the keyboard. */
  held?: ReadonlySet<string>;
  /** Marks by code. */
  marks?: Readonly<Record<string, KeyMark>>;
  /** Hides the diagram until a key it draws is held, and for this many seconds after the last is let go.
   *  Without it the diagram always shows. */
  linger?: number;
  /** Forwarded to every bank: lets a key print a two-line spelling, as Pg / Up. */
  wrap?: boolean;
  /** Font-family forwarded to every key. */
  font?: string;
  className?: string;
}

const NO_KEYS: ReadonlySet<string> = new Set();
const asKey = (key: KeyboardKey) => (typeof key === 'string' ? { code: key } : key);
const renders = (node: ReactNode): boolean => {
  if (node == null || typeof node === 'boolean' || node === '') return false;
  if (typeof node !== 'object' || isValidElement(node)) return true;
  return Children.toArray(node).some((child) => child !== '');
};
/** What a mark prints under its key: its icon where the icon draws anything, else its caption. */
const underOf = (mark: KeyMark | undefined): ReactNode =>
  mark && (renders(mark.icon) ? mark.icon : renders(mark.caption) ? mark.caption : undefined);

/**
 * A keyboard, or the part of one a set of keys needs. Given a layout, it draws each key where the
 * keyboard puts it and groups them into `KeyBank`s the way the keyboard does, so a function row or a
 * navigation cluster prints its legends at one size. Keys held down light up; marked keys carry what
 * they do.
 */
export function KeyDiagram({
  layout, keys, platform, legend = 'auto', labels, held = NO_KEYS, marks, linger, wrap = true, font, className,
}: KeyDiagramProps) {
  const legendPlatform = useLegendPlatform(platform ?? layout?.platform);
  const legendOpts = useMemo(
    () => ({ platform: legendPlatform, legend, labels }),
    [legendPlatform, legend, labels],
  );
  const placement = useMemo(() => {
    if (!layout) return null;
    if (!keys) return placeKeys(layout);
    const asked = new Map(keys.map((k) => [asKey(k).code, asKey(k).label]));
    const placed = placeKeys(layout, new Set(asked.keys()));
    const relabel = (k: PlacedKey) => {
      const label = asked.get(k.code);
      return label === undefined ? k : { ...k, label };
    };
    return { ...placed, banks: placed.banks.map((bank) => ({ ...bank, keys: bank.keys.map(relabel) })) };
  }, [layout, keys]);
  const tintCss = useTintColorCss();
  const drawn = useMemo(
    () => placement ? placement.banks.flatMap((bank) => bank.keys) : (keys ?? []).map(asKey),
    [keys, placement],
  );
  const up = useLinger(drawn.some((k) => held.has(k.code)), linger);
  const captions = useMemo(() => {
    if (!marks) return undefined;
    const captions = new Map<string, ReactNode>();
    for (const { code } of drawn) {
      const under = underOf(getOwn(marks, code));
      if (under !== undefined) captions.set(code, under);
    }
    return captions;
  }, [drawn, marks]);
  const captioned = captions !== undefined && captions.size > 0;

  const slot = (key: Pick<PlacedKey, 'code' | 'label'> & { width?: number }, id: string, place?: PlacedKey) => {
    const width = place?.width ?? key.width;
    const mark = marks && getOwn(marks, key.code);
    const tint = tintCss(mark?.tint);
    const vars = {
      ...(place && { '--x': place.x, '--y': place.y }),
      ...(width !== undefined && { '--w': width }),
      ...(tint && { '--tint': tint }),
    } as CSSProperties;
    const under = captions?.get(key.code);
    const isHeld = held.has(key.code);
    const printed = keyLegendFromCode(key.code, legendOpts);
    return (
      <span
        key={id}
        className={s.slot}
        // Places and tints are the caller's data, with no static home in the stylesheet.
        style={vars}
        data-code={key.code}
        data-sized={width !== undefined || undefined}
        data-held={isHeld || undefined}
        data-tinted={tint ? true : undefined}
        data-dimmed={mark?.dimmed || undefined}
      >
        <KeyCap
          className={s.cap}
          label={key.label ?? printed.label}
          name={key.label === undefined || key.label === printed.label ? printed.name : undefined}
          modifier={printed.modifier}
          font={font}
          fixed={width !== undefined}
        />
        {isHeld && <span className={s.heldText}> held</span>}
        {under === undefined ? null : <span className={s.caption}>{under}</span>}
      </span>
    );
  };

  const root = [s.diagram, className].filter(Boolean).join(' ');
  const state = {
    'data-lingers': linger !== undefined || undefined,
    'data-up': up || undefined,
    'data-captioned': captioned || undefined,
    // Hidden by opacity alone, it would still take focus and be read out.
    ref: inertWhen(!up),
  };

  if (!placement) {
    return (
      <span className={[root, s.row].join(' ')} {...state}>
        {reactKeysOf(drawn).map((id, i) => slot(drawn[i]!, id))}
      </span>
    );
  }
  return (
    <div
      className={[root, s.board].join(' ')}
      style={{ '--cols': placement.width, '--rows': placement.height } as CSSProperties}
      {...state}
    >
      {placement.banks.map((bank) => (
        <KeyBank key={bank.id} wrap={wrap}>
          {reactKeysOf(bank.keys).map((id, i) => slot(bank.keys[i]!, id, bank.keys[i]))}
        </KeyBank>
      ))}
    </div>
  );
}

/** A React key for each of `keys`: its code, numbered past its first appearance, since a row may draw a code twice. */
function reactKeysOf(keys: readonly { code: string }[]): string[] {
  const seen = new Map<string, number>();
  return keys.map(({ code }) => {
    const n = (seen.get(code) ?? 0) + 1;
    seen.set(code, n);
    return n === 1 ? code : `${code}#${n}`;
  });
}

/** Up while `busy`, and for `linger` seconds after; always up without a `linger`. */
function useLinger(busy: boolean, linger: number | undefined): boolean {
  const [wasBusy, setWasBusy] = useState(busy);
  const [lingering, setLingering] = useState(false);
  if (busy !== wasBusy) {
    setWasBusy(busy);
    setLingering(!busy && linger !== undefined);
  } else if (lingering && linger === undefined) {
    setLingering(false);
  }
  const releasedAt = useRef(0);
  useEffect(() => {
    if (lingering) releasedAt.current = Date.now();
  }, [lingering]);
  useEffect(() => {
    if (!lingering || linger === undefined) return;
    // Timed from the release, so a linger changed meanwhile does not start the wait again.
    return after(Math.max(0, releasedAt.current + linger * 1000 - Date.now()), () => setLingering(false));
  }, [lingering, linger]);
  return linger === undefined || busy || lingering;
}
