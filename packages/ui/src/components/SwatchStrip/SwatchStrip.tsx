import { useId, useState, type ReactElement } from 'react';
import { hexAlpha, normalizeHex, rgbaToHex, tryParseColor } from '@weasel-js/paint';
import type { RunAlign } from '@weasel-js/geom';
import { useRun } from '../Run';
import { SwatchGrid, swatchId, type SwatchSelect, type SwatchGridOption } from '../SwatchGrid';
import { SwatchRings, type SwatchRingGroup } from '../SwatchGrid/SwatchRings';
import { Select } from '../Select';
import { holdScope, useControlAccess, type HoldProps } from '../Disabled';
import { heldState } from '../Disabled/controlHold';
import {
  normalizeRecentColor,
  useRecentColors,
  useRecentColorsStore,
  type RecentColorsStore,
} from '../RecentColors';
import { RecentColorsScope } from '../RecentColors/RecentColorsProvider';
import { BUILTIN_PALETTES, type SwatchPalette } from './palettes';
import s from './SwatchStrip.module.css';

/** What {@link SwatchStrip} is told when a swatch applies: its color, whatever its id, and the swatch. */
export type SwatchColorSelect = (color: string | null, option: SwatchGridOption) => void;

/** Props for {@link SwatchStrip}. Disabled or read-only, its swatches and palette picker are held as a
 *  {@link SwatchGrid}'s are. */
export interface SwatchStripProps extends HoldProps {
  /** The color to mark current, in either row. `null` marks "no paint". */
  value?: string | null;
  /** A swatch applied: click, Enter or Space, with its color and the swatch. */
  onSelect: SwatchColorSelect;
  /** The alternate target, as on {@link SwatchGrid}: shift-click,
   *  right-click, Shift+Enter. */
  onAltSelect?: SwatchColorSelect;
  /** The preset palettes on offer. Default {@link BUILTIN_PALETTES}. More
   *  than one adds a picker. */
  palettes?: readonly SwatchPalette[];
  /** The shown palette's id, controlled. */
  palette?: string;
  /** The shown palette's id to start on, uncontrolled. Default: the first. */
  defaultPalette?: string;
  onPaletteChange?: (id: string) => void;
  /** Where the recent row reads from and applies record into. Default: the
   *  nearest {@link RecentColorsProvider}'s. With neither there is no recent
   *  row. */
  store?: RecentColorsStore;
  /** Swatches per row, for the recent row and any palette that sets none.
   *  Default 10. */
  columns?: number;
  /** Where each grid's last row sits, as on {@link SwatchGrid}. */
  align?: RunAlign;
  'aria-label'?: string;
  className?: string;
}

/** A color as a screen reader should hear it: the hex, and the opacity
 *  when it is not opaque. Any other CSS color reads as written. */
export function describeColor(color: string): string {
  const c = normalizeRecentColor(color) ?? color;
  if (!c.startsWith('#') || c.length !== 9) return c;
  const alpha = hexAlpha(c);
  if (alpha === 1) return c.slice(0, 7);
  // Rounded short of 100% and past 0%, so a nearly opaque or nearly clear color is not heard as wholly so.
  const percent = alpha === 0 ? 0 : Math.min(99, Math.max(1, Math.round(alpha * 100)));
  return `${c.slice(0, 7)}, ${percent}% opacity`;
}

/** A color as {@link same} compares it: its channels as paint reads them, a keyword paint cannot read (`currentColor`)
 *  in lowercase, as CSS reads keywords in any case, anything else as the recent colors spell it, and a blank as null. */
function colorRead(color: string): readonly [number, number, number, number] | string | null {
  const text = normalizeRecentColor(color);
  if (text === null) return null;
  return tryParseColor(text) ?? (KEYWORD.test(text) ? text.toLowerCase() : text);
}

const KEYWORD = /^[a-z][a-z-]*$/i;

const byteHex = (rgba: readonly [number, number, number, number]): string => normalizeHex(rgbaToHex(rgba), 'rgba');

/** Whether `a` and `b` are one color, channel for channel, or `byByte`, once each channel is rounded to eight bits. A
 *  blank names no color, so it is the same as nothing. */
function same(a: string | null, b: string | null, byByte: boolean): boolean {
  if (a === null || b === null) return a === b;
  const x = colorRead(a);
  const y = colorRead(b);
  if (x === null || y === null) return false;
  if (typeof x === 'string' || typeof y === 'string') return x === y;
  return byByte ? byteHex(x) === byteHex(y) : x.every((c, i) => c === y[i]);
}

/**
 * The swatches a color picker sits beside: the recently used colors, most
 * recent first, above a preset palette. Applying any swatch records it, so
 * it moves to the head of the recent row — as does a color committed
 * through any other picker under the same {@link RecentColorsProvider}.
 *
 * Like {@link SwatchGrid} it applies nothing itself; `onSelect` and
 * `onAltSelect` hand the color to the app.
 *
 * Inside a curved `Along` its rows lie on rings as a {@link SwatchGrid}'s do: the recent rows on the outermost, the
 * palette's further in, each section's heading or palette picker first on its first ring.
 */
export function SwatchStrip(props: SwatchStripProps): ReactElement {
  const { value, className } = props;
  const access = useControlAccess(props);
  const onSelect: SwatchSelect = (_, o) => props.onSelect(o.value, o);
  const alt = props.onAltSelect;
  const onAltSelect: SwatchSelect | undefined = alt && ((_, o) => alt(o.value, o));
  const palettes = props.palettes ?? BUILTIN_PALETTES;
  const columns = props.columns ?? 10;
  const ctxStore = useRecentColorsStore();
  const store = props.store ?? ctxStore;
  const recent = useRecentColors(store);
  const recentHeading = useId();

  const firstPalette = palettes[0]?.id;
  const [ownPalette, setOwnPalette] = useState(props.defaultPalette ?? firstPalette);
  if (props.palette === undefined && ownPalette === undefined && firstPalette !== undefined) setOwnPalette(firstPalette);
  const paletteId = props.palette ?? ownPalette;
  const shown = palettes.find((p) => p.id === paletteId) ?? palettes[0];
  const choosePalette = (id: string): void => {
    setOwnPalette(id);
    props.onPaletteChange?.(id);
  };

  const recentOptions: SwatchGridOption[] = recent.map((c) => ({ value: c, label: describeColor(c) }));
  // Match on the color, not its spelling, so `#F00` and `red` light `#ff0000ff`; the exact color before one only
  // eight bits close to it.
  const currentIn = (options: readonly SwatchGridOption[]): string | null | undefined => {
    if (value === undefined) return undefined;
    const match = options.find((o) => same(o.value, value, false)) ?? options.find((o) => same(o.value, value, true));
    return match && swatchId(match);
  };

  const run = useRun();
  const curved = run.shape !== undefined && run.shape.kind !== 'line' ? run.shape : undefined;

  // On a ring the picker's own name says the palette, so its label is only heard: a visible one would stand out of the ring.
  const paletteLead = shown && (palettes.length > 1 ? (
    <Select<string>
      {...(curved ? { 'aria-label': 'Palette' } : { label: 'Palette' })}
      orientation="row"
      options={palettes.map((p) => ({ value: p.id, label: p.name }))}
      selectedKey={shown.id}
      onSelectionChange={(next) => next !== null && choosePalette(next)}
    />
  ) : (
    <div className={s.heading}>{shown.name}</div>
  ));

  const rings: SwatchRingGroup[] = [];
  if (store) {
    rings.push({
      key: 'recent', label: 'Recent colors', options: recentOptions, value: currentIn(recentOptions), columns,
      lead: <div className={s.heading}>Recent</div>, empty: <p className={s.empty}>No recent colors</p>,
    });
  }
  // One key whichever palette shows, so switching keeps the picker leading the ring mounted, and focused.
  if (shown) rings.push({ key: 'palette', label: shown.name, options: shown.colors, value: currentIn(shown.colors), columns: shown.columns ?? columns, lead: paletteLead });

  const grids = curved ? (
    <SwatchRings shape={curved} align={run.align ?? 'center'} groups={rings} onSelect={onSelect} onAltSelect={onAltSelect} />
  ) : (
    <>
      {store && (
        <section className={s.section} aria-labelledby={recentHeading}>
          <div id={recentHeading} className={s.heading}>Recent</div>
          {recentOptions.length > 0 ? (
            <SwatchGrid
              aria-label="Recent colors"
              options={recentOptions}
              value={currentIn(recentOptions)}
              columns={columns}
              align={props.align}
              onSelect={onSelect}
              onAltSelect={onAltSelect}
            />
          ) : (
            <p className={s.empty}>No recent colors</p>
          )}
        </section>
      )}
      {shown && (
        <section className={s.section}>
          {paletteLead}
          <SwatchGrid
            key={shown.id}
            aria-label={shown.name}
            options={shown.colors}
            value={currentIn(shown.colors)}
            columns={shown.columns ?? columns}
            align={props.align}
            onSelect={onSelect}
            onAltSelect={onAltSelect}
          />
        </section>
      )}
    </>
  );

  return (
    <div
      className={[curved ? s.rings : s.root, className].filter(Boolean).join(' ')}
      role="group"
      aria-label={props['aria-label'] ?? 'Swatches'}
      data-held={heldState(access)}
    >
      {/* A store given by prop is where applies here record too. Always wrapped, so a store that comes, goes, or
          becomes the context's does not remount the grids. */}
      {holdScope(props, <RecentColorsScope store={store}>{grids}</RecentColorsScope>)}
    </div>
  );
}
