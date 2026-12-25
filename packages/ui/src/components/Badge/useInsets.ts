import { useLayoutEffect, useMemo, useState } from 'react';
import type { ShapeInsets } from './types';
import type { BaseModule, BaseSampler } from './bases/types';
import { fitInsets, outlineSamples } from './bases/inscribedRect';
import { inwardReach } from './composeOutline';
import type { BadgeEffectSpec } from './effects';
import { borderBoxOf, cssPx, watchResize } from '@weasel-js/react';
import { logicalPaddingOf } from './paddingSides';

const NONE: ShapeInsets = { top: 0, right: 0, bottom: 0, left: 0 };
const SIDES = ['top', 'right', 'bottom', 'left'] as const;

export interface InsetSource<P> {
  insets?: ShapeInsets | ((params: P) => ShapeInsets);
  fitsContent?: boolean;
  build?: BaseModule<P>['build'];
}

/** The content's layout size, and the padding its badge has apart from the insets, in CSS px. */
interface Measured { width: number; height: number; pad: ShapeInsets }

const same = (a: Measured, b: Measured) =>
  a.width === b.width && a.height === b.height && SIDES.every((side) => a.pad[side] === b.pad[side]);

/**
 * The padding of `badge` that its `--badge-inset-*` properties did not put there. Plain padding in
 * its own `style` outranks the stylesheet that adds the insets, so a side it covers holds none: a physical side by
 * its own longhand or the shorthand, and by the logical paddings that land on it in the badge's writing mode and
 * direction.
 */
export function ownPadding(badge: HTMLElement): ShapeInsets {
  const cs = getComputedStyle(badge);
  const st = badge.style;
  const mode = cs.writingMode || 'horizontal-tb';
  const dir = cs.direction || 'ltr';
  const plain = (name: typeof SIDES[number]) =>
    [`padding-${name}`, 'padding', ...logicalPaddingOf(name, mode, dir)].some((prop) => st.getPropertyValue(prop) !== '');
  const inset = (name: typeof SIDES[number]) => (plain(name) ? 0 : cssPx(st.getPropertyValue(`--badge-inset-${name}`)));
  const side = (name: typeof SIDES[number], computed: string) => Math.max(0, cssPx(computed) - inset(name));
  return {
    top: side('top', cs.paddingTop),
    right: side('right', cs.paddingRight),
    bottom: side('bottom', cs.paddingBottom),
    left: side('left', cs.paddingLeft),
  };
}

/** The size of `content` and its badge's own padding, watched on the node itself, so a remounted one is followed. */
function useMeasured(content: HTMLElement | null, enabled: boolean): Measured | null {
  const [measured, setMeasured] = useState<Measured | null>(null);
  useLayoutEffect(() => {
    const el = enabled ? content : null;
    const badge = el?.parentElement;
    if (!el || !badge) return;
    const set = (width: number, height: number) => {
      if (width <= 0 || height <= 0) return;
      const next = { width, height, pad: ownPadding(badge) };
      setMeasured((was) => (was && same(was, next) ? was : next));
    };
    const r = el.getBoundingClientRect();
    let size = { width: r.width, height: r.height };
    set(size.width, size.height);
    // The badge is watched for its own padding, which changes its size and not the content's.
    // The observer's size is the layout's own, where a bounding rect is scaled by any transform.
    return watchResize([el, badge], (entries) => {
      const entry = entries.find((e) => e.target === el);
      if (entry?.borderBoxSize?.[0]) size = borderBoxOf(entry);
      set(size.width, size.height);
    });
  }, [content, enabled]);
  // A padding change resizes the badge, not the content the observer watches, so this reads it after every render.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- no dep says the padding changed; the setter keeps unchanged state.
  useLayoutEffect(() => {
    const badge = enabled ? content?.parentElement : null;
    if (!badge) return;
    const pad = ownPadding(badge);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the badge's padding is only readable from a committed layout
    setMeasured((was) => (was && !SIDES.every((side) => was.pad[side] === pad[side]) ? { ...was, pad } : was));
  });
  return enabled ? measured : null;
}

/** What moves a base's outline off the base: its effects, and its `bloat` in CSS px. */
export interface Moved { effects?: readonly BadgeEffectSpec[]; bloat: number }

const STILL: Moved = { bloat: 0 };

/** Rounds of sampling an outline at the box the last fit made, past which the fit stops where it got to. */
const MAX_ROUNDS = 8;

const sameInsets = (a: ShapeInsets, b: ShapeInsets) => SIDES.every((side) => Math.abs(a[side] - b[side]) < 1e-6);

/**
 * `fitInsets` for `content` against the outline `build` makes at the box the padding gives it, so an outline sized
 * in CSS px (a radius, a chamfer, a taper) is read at the size it draws at. A fit changes the box, so the outline is
 * built again at the new one and fitted again, the padding only growing, until the content clears it.
 * `floor` itself when it already does.
 */
function fitAtBox(
  build: (boxW: number, boxH: number) => BaseSampler,
  content: { width: number; height: number },
  floor: ShapeInsets,
  clear: number,
): ShapeInsets {
  let insets = floor;
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const box = { width: content.width + insets.left + insets.right, height: content.height + insets.top + insets.bottom };
    const { points, margin } = outlineSamples(build(box.width, box.height), box.width, box.height);
    const next = fitInsets(points, content, insets, clear, margin);
    if (next === insets || sameInsets(next, insets)) return insets;
    insets = next;
  }
  return insets;
}

/**
 * The padding, no side under `floor`, that keeps `content` inside the outline `moved` composes on
 * the base `build` makes, at the least clearance that does. `floor` itself when that already does.
 */
export function fitMoved(
  build: (boxW: number, boxH: number) => BaseSampler,
  content: { width: number; height: number },
  floor: ShapeInsets,
  moved: Moved,
): ShapeInsets {
  let insets = fitAtBox(build, content, floor, 0);
  let clear = 0;
  // The clearance only grows, so this ends: nothing asks for more than the furthest move.
  for (;;) {
    const box = { width: content.width + insets.left + insets.right, height: content.height + insets.top + insets.bottom };
    const held = { left: insets.left, top: insets.top, right: insets.left + content.width, bottom: insets.top + content.height };
    // In half pixels, so a change in the outline's length, which sets how many times an effect
    // repeats along it, seldom changes the clearance.
    const need = Math.ceil(inwardReach(build(box.width, box.height), moved.effects, moved.bloat, box, held) * 2) / 2;
    if (need <= clear) return insets;
    clear = need;
    insets = fitAtBox(build, content, floor, clear);
  }
}

/**
 * The padding a shape or base adds around the badge's content. A base that `fitsContent` has
 * an outline that can dip inside its box, so its declared `insets`
 * stand while they keep `content` clear of the outline, and grow when they do not. `content` is the element itself,
 * held in state through a callback ref, so a remounted one is measured in place of the one it replaced.
 * `moved` is what the drawn outline adds to the base's own.
 */
export function useInsets<P>(source: InsetSource<P>, params: P, content: HTMLElement | null, moved: Moved = STILL): ShapeInsets {
  const fits = source.fitsContent === true && source.build !== undefined;
  const measured = useMeasured(content, fits);
  const key = fits ? JSON.stringify(params) : '';
  const movedKey = fits ? JSON.stringify(moved) : '';
  const declared = (typeof source.insets === 'function' ? source.insets(params) : source.insets) ?? NONE;
  const { top, right, bottom, left } = declared;
  const fitted = useMemo(() => {
    if (!fits || !measured) return null;
    // The badge's own padding counts toward clearing the outline, so it is fitted with the insets and taken back out.
    const { pad } = measured;
    const floor = { top: top + pad.top, right: right + pad.right, bottom: bottom + pad.bottom, left: left + pad.left };
    const all = fitMoved((w, h) => source.build!(params, w, h), measured, floor, moved);
    if (all === floor) return null;
    const less = (a: number, b: number) => Math.round((a - b) * 100) / 100;
    return { top: less(all.top, pad.top), right: less(all.right, pad.right), bottom: less(all.bottom, pad.bottom), left: less(all.left, pad.left) };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `params` and `moved` are fresh objects every render; the keys are their values.
  }, [fits, measured, top, right, bottom, left, source.build, key, movedKey]);
  return fitted ?? declared;
}
