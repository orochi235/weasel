import {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
} from 'react';
import { relayRef, watchResize } from '@weasel-js/react';
import { sameList } from '@weasel-js/registry';
import { ownMatches } from '@weasel-js/gestures';
import { useElementSize } from '@weasel-js/routing/react';
import { formatNumber, linearScale, type ContinuousScale, type TickSet } from '@weasel-js/scale';
import s from './Ruler.module.css';
import { roundness, thinLabels, type LabelBox } from './thinLabels';

/** Clear space, in px, every shown label keeps from its neighbors. */
const LABEL_GAP_PX = 4;

/** A notch on a {@link Ruler}. */
export interface RulerTick {
  /** Where it sits, in the scale's domain. */
  at: number;
  label?: ReactNode;
  /**
   * 0 (default) is a major tick. Where labels would crowd, a higher level gives
   * way first, then the less round value: 1/3 outlasts 1/12, 50 outlasts 40.
   */
  level?: number;
}

/** Ticks a {@link Ruler} places itself, on the finest 1/2/5 step that keeps them `minSpacing` px apart. */
export interface RulerSpacing {
  /** Smallest gap between neighboring ticks, in px. */
  minSpacing: number;
  /** Ticks closer than this to either end are dropped, in px. Default 0. */
  inset?: number;
  /** A tick's label. Default the value written as plainly as the step allows. */
  format?: (value: number, ticks: TickSet) => ReactNode;
}

/** Props for {@link Ruler}. */
export interface RulerProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** From the domain onto the ruler's length, as `[0, 1]`. */
  scale: ContinuousScale;
  /**
   * The ticks, or how to space them. Spaced ticks are even in value, so a
   * scale that is not linear gives its ticks as a list.
   */
  ticks?: readonly RulerTick[] | RulerSpacing;
  /**
   * `'notch'` (default) draws a short notch at the bottom with its label
   * centered above; `'line'` draws a line from the top with its label beside it.
   * A notch reaches `--wzl-ruler-reach` past the bottom edge.
   */
  look?: 'notch' | 'line';
  /** Marks on the ruler: {@link RulerMark}s, or anything else. */
  children?: ReactNode;
}

/** What a {@link RulerMark} reads from its ruler: the scale it is placed on, and the look it draws itself in. */
interface RulerFrame { scale: ContinuousScale; look: 'notch' | 'line' }
const RulerContext = createContext<RulerFrame | null>(null);

const place = (scale: ContinuousScale, at: number): string => `${scale.position(at) * 100}%`;

interface RulerLabel { el: HTMLElement; rank: number; at: number; empty: boolean; inward?: boolean }

/** Nothing drawn: a `null` label, or a component that rendered nothing. */
const isEmpty = (el: Element): boolean => el.childElementCount === 0 && !el.textContent?.trim();

/** The ruler's mark and tick labels, each saying whether it draws nothing. A mark's label ranks `-Infinity`, so it
 *  always shows. */
function rulerLabels(root: HTMLElement): RulerLabel[] {
  const labels: RulerLabel[] = [];
  // A mark may sit inside any wrapper the consumer renders, so it is found at any depth, short of a nested ruler.
  for (const el of ownMatches(root, '[data-ruler-mark] > [data-ruler-label]', '[data-ruler]')) {
    labels.push({ el, rank: -Infinity, at: Number(el.parentElement!.dataset.rulerMark), empty: isEmpty(el) });
  }
  const ticks = root.querySelectorAll<HTMLElement>(':scope > [data-tick-at]');
  const right = ticks[0]?.dataset.look === 'line' ? root.getBoundingClientRect().right : undefined;
  ticks.forEach((tick, index) => {
    const el = tick.firstElementChild as HTMLElement | null;
    if (!el) return;
    let inward: boolean | undefined;
    if (right !== undefined) {
      const box = tick.getBoundingClientRect();
      const at = tick.dataset.side === 'end' ? box.right : box.left;
      inward = at + box.width > right;
    }
    const rank = inward && index === ticks.length - 1 ? -Infinity : Number(tick.dataset.tickLevel ?? 0);
    labels.push({ el, rank, inward, at: Number(tick.dataset.tickAt), empty: isEmpty(el) });
  });
  return labels;
}

function labelBox({ el, rank, at }: RulerLabel): LabelBox {
  const { left, right } = el.getBoundingClientRect();
  return { left, right, rank, roundness: roundness(at) };
}

/** Hides every tick label that would crowd a mark's label or a label that outranks it; the notch stays. An empty
 *  label crowds nothing. */
function thinTickLabels(all: readonly RulerLabel[]): void {
  for (const { el, inward } of all) {
    if (inward === undefined) continue;
    const tick = el.parentElement!;
    if (inward && tick.dataset.side !== 'end') tick.dataset.side = 'end';
    else if (!inward && tick.dataset.side === 'end') tick.removeAttribute('data-side');
  }
  const labels = all.filter((l) => !l.empty);
  const shown = thinLabels(labels.map(labelBox), LABEL_GAP_PX);
  labels.forEach(({ el }, i) => {
    if (el.hasAttribute('data-crowded') === shown[i]) el.toggleAttribute('data-crowded', !shown[i]);
  });
}

interface LabelWatch { follow(els: readonly Element[]): void; stop(): void }

/** Calls `onResize` when any label it follows resizes; `follow` re-watches only when the labels are other elements. */
function watchLabels(onResize: () => void): LabelWatch {
  let els: readonly Element[] = [];
  let unwatch = (): void => {};
  return {
    follow(next) {
      if (sameList(els, next)) return;
      unwatch();
      els = next;
      unwatch = watchResize(els, onResize);
    },
    stop() { unwatch(); els = []; },
  };
}

const isList = (ticks: RulerProps['ticks']): ticks is readonly RulerTick[] => Array.isArray(ticks);

function spacedTicks(scale: ContinuousScale, length: number, spacing: RulerSpacing): RulerTick[] {
  const set = linearScale({ domain: scale.domain, range: [0, length] }).spacedTicks(spacing);
  const format = spacing.format ?? ((v: number) => formatNumber(v, set.step));
  return set.values.map((at) => ({ at, label: format(at, set) }));
}

/**
 * A strip of ticks along one scale. Where tick labels would crowd, the less
 * important give way and leave their notch unlabeled; a {@link RulerMark}'s
 * label is always shown. Children are drawn over the ticks.
 */
export const Ruler = forwardRef<HTMLDivElement, RulerProps>(function Ruler(props, ref) {
  const { scale, ticks, look = 'notch', className, children, ...rest } = props;
  const rootRef = useRef<HTMLDivElement | null>(null);
  const setRoot = useCallback((el: HTMLDivElement | null) => {
    rootRef.current = el;
    return relayRef(ref, el, () => { rootRef.current = null; });
  }, [ref]);
  const { width } = useElementSize(rootRef);
  // Collision is a matter of rendered text width, so it is read from layout after every render rather than computed,
  // and again whenever a label resizes with the ruler unchanged, as when a web font loads.
  const labelWatch = useRef<LabelWatch | null>(null);
  useLayoutEffect(() => {
    // Every label is watched, an empty one too, so one that fills in later, as a label still loading does, is measured.
    const watch = watchLabels(() => { if (rootRef.current) thinTickLabels(rulerLabels(rootRef.current)); });
    labelWatch.current = watch;
    return () => { watch.stop(); labelWatch.current = null; };
  }, []);
  useLayoutEffect(() => {
    if (!rootRef.current) return;
    const labels = rulerLabels(rootRef.current);
    thinTickLabels(labels);
    labelWatch.current?.follow(labels.map((l) => l.el));
  });

  const shown = ticks === undefined ? [] : isList(ticks) ? ticks : spacedTicks(scale, width, ticks);
  const frame = useMemo(() => ({ scale, look }), [scale, look]);

  return (
    <div {...rest} ref={setRoot} data-ruler="" className={[s.ruler, className].filter(Boolean).join(' ')}>
      {shown.map((tick, i) => (
        <span key={i} className={s.tick} data-look={look} data-tick-at={tick.at} data-tick-level={tick.level} style={{ left: place(scale, tick.at) }}>
          <span className={s.label}>{tick.label}</span>
        </span>
      ))}
      <RulerContext.Provider value={frame}>{children}</RulerContext.Provider>
    </div>
  );
});

/** Props for {@link RulerMark}. */
export interface RulerMarkProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'> {
  /** Where it sits, in the ruler's domain. */
  at: number;
  /** Always shown; tick labels near it give way. */
  label?: ReactNode;
  /** The mark closes the ruler at this end: it is drawn just inside it, and its label hangs inward. A cursor at the
   *  ruler's end closes it unless told otherwise, so it stays in view there. */
  side?: 'start' | 'end';
  /** A full-height accent line, as a playhead or a pointer reading is drawn, rather than an emphasized tick. */
  cursor?: boolean;
}

/** A point marked on the {@link Ruler} it is a child of: a range's end, a playhead. */
export function RulerMark({ at, label, side, cursor, className, style, ...rest }: RulerMarkProps): ReactElement {
  const frame = useContext(RulerContext);
  if (!frame) throw new Error('RulerMark must be a child of a Ruler');
  const { scale, look } = frame;
  return (
    <span
      {...rest}
      className={[s.tick, cursor ? s.cursor : s.mark, className].filter(Boolean).join(' ')}
      // Its own look, not one an enclosing ruler's selector reaches it by: a ruler nested in another keeps its own.
      data-look={look}
      data-ruler-mark={at}
      data-side={side ?? (cursor && scale.position(at) >= 1 ? 'end' : undefined)}
      style={{ ...style, left: place(scale, at) }}
    >
      <span className={s.label} data-ruler-label="">{label}</span>
    </span>
  );
}
