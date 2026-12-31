import { useLayoutEffect, useRef, type RefObject } from 'react';
import { instanceRootOf } from '@weasel-js/gestures';
import { scrolledPlaceOf } from '@weasel-js/routing';
import { prefersReducedMotion } from '@weasel-js/react';
import type { PrefDrop } from './drop';
import { drawnBy, FORM_ATTR, PATH_ATTR, RAIL_ATTR } from '../schemaReads/selection';

const REFLOW = 'pref-drop-reflow';
const MOVED = `[${PATH_ATTR}], [${RAIL_ATTR}], [data-drop-placeholder]`;

interface Offset { x: number; y: number }
const ZERO: Offset = { x: 0, y: 0 };

/** Where everything a form drew lay at its last render, and what that render drew. */
interface Seen { root: unknown; page: string; width: number; height: number; spots: Map<string, Offset> }

/** Whether `form` draws `el` itself, not a form nested in one of its rows: the rule {@link drawnBy} follows. */
const drawsItself = (form: Element, el: Element): boolean => {
  const owner = instanceRootOf(el, `[${FORM_ATTR}]`);
  return owner === null || owner === form || !form.contains(owner);
};

/** The slides running on what `form` draws itself; a nested form's are its own. */
const slidesOf = (form: Element): Map<Element, Animation> => {
  const out = new Map<Element, Animation>();
  // Optional-called: jsdom's elements have no `getAnimations`.
  for (const a of form.getAnimations?.({ subtree: true }) ?? []) {
    const target = (a.effect as KeyframeEffect | null)?.target;
    if (a.id === REFLOW && target && drawsItself(form, target)) out.set(target, a);
  }
  return out;
};

const ownSlide = (el: Element): Offset => {
  const m = new DOMMatrixReadOnly(getComputedStyle(el).transform);
  return { x: m.m41, y: m.m42 };
};

/**
 * How far from where it lies each element of a form is drawn right now, part-way through a slide of its own or
 * of something it is inside.
 */
export function slidesIn(form: Element): (el: Element) => Offset {
  const sliding = new Map([...slidesOf(form).keys()].map((el) => [el, ownSlide(el)]));
  if (sliding.size === 0) return () => ZERO;
  return (el) => {
    let x = 0;
    let y = 0;
    for (let at: Element | null = el; at && at !== form; at = at.parentElement) {
      const own = sliding.get(at);
      if (own) { x += own.x; y += own.y; }
    }
    return { x, y };
  };
}

const milliseconds = (time: string): number => parseFloat(time) * (time.trim().endsWith('ms') ? 1 : 1000);

/**
 * Slides what a form draws from where it lay to where a change of `drop` puts it. A row, a group, and a rail
 * entry are each followed by path, and a placeholder by the path its node was dragged from, so a row picked up
 * slides to where it would land. Nothing slides when `root` or `page` changes: that is another form.
 */
export function useDropMotion(form: RefObject<Element | null>, on: boolean, drop: PrefDrop | null, root: unknown, page: string): void {
  const seen = useRef<Seen | null>(null);
  // Every render: a row can move for reasons the form is not told of, and the next slide starts from where it lay.
  useLayoutEffect(() => {
    const el = form.current;
    if (!on) {
      // Turned off mid-slide: nothing goes on moving. Asked only as it turns off, not on every render.
      if (seen.current && el) for (const a of slidesOf(el).values()) a.cancel();
      // Motion off forgets where things lay, so turning it back on slides nothing from a layout it never followed.
      seen.current = null;
      return;
    }
    if (!el || typeof el.animate !== 'function') return;
    const running = slidesOf(el);
    const slide = slidesIn(el);
    const was = seen.current;
    const fresh = !was || was.root !== root || was.page !== page || was.width !== el.clientWidth || was.height !== el.clientHeight
      || prefersReducedMotion();
    const counts = new Map<string, number>();
    const spots = new Map<string, Offset>();
    /** How far each element's place moved since the last render. */
    const moved = new Map<Element, Offset>();
    const slides: Array<[Element, Offset]> = [];
    // In document order, so what an element is inside is read before it.
    for (const e of drawnBy(el, MOVED)) {
      const above = e.parentElement!.closest(MOVED);
      const carried = (above && moved.get(above)) || ZERO;
      const key = claimKey(e, drop, counts);
      const scroller = e.parentElement!.closest('[data-pref-scroll]');
      // A fragment has no box of its own (`display: contents`), so its rect says nothing of where it lies.
      const at = getComputedStyle(e).display === 'contents' ? null : scrolledPlaceOf(e, scroller && el.contains(scroller) ? scroller : el);
      if (!at) {
        // Flattened: nothing says where it lies, so it keeps the place it last had, and what it holds is carried as
        // it is.
        moved.set(e, carried);
        const kept = key === null ? undefined : was?.spots.get(key);
        if (key !== null && kept) spots.set(key, kept);
        continue;
      }
      const under = slide(e);
      const spot = { x: at.x - under.x, y: at.y - under.y };
      if (key !== null) spots.set(key, spot);
      const prev = key === null || fresh ? undefined : was.spots.get(key);
      const shift = prev ? { x: prev.x - spot.x, y: prev.y - spot.y } : carried;
      moved.set(e, shift);
      // What the slide of the thing it is inside does not already carry it through.
      const local = { x: shift.x - carried.x, y: shift.y - carried.y };
      if (Math.abs(local.x) > 0.5 || Math.abs(local.y) > 0.5) {
        const own = running.has(e) ? ownSlide(e) : ZERO;
        slides.push([e, { x: local.x + own.x, y: local.y + own.y }]);
      }
    }
    seen.current = { root, page, width: el.clientWidth, height: el.clientHeight, spots };
    if (fresh) {
      for (const a of running.values()) a.cancel();
      return;
    }
    if (slides.length === 0) return;
    const style = getComputedStyle(el);
    const fast = milliseconds(style.getPropertyValue('--wzl-motion-fast'));
    // Only a token missing or unreadable falls back; a zero turns the slide off.
    const duration = Number.isFinite(fast) ? fast : 120;
    if (duration <= 0) {
      for (const a of running.values()) a.cancel();
      return;
    }
    const easing = style.getPropertyValue('--wzl-ease-out-cubic').trim() || 'ease-out';
    for (const [e, from] of slides) {
      running.get(e)?.cancel();
      e.animate([{ transform: `translate(${from.x}px, ${from.y}px)` }, { transform: 'none' }], { duration, easing, id: REFLOW });
    }
  });
}

/** Claims the key that follows an element from one render to the next, counting it in `counts`, or null for one that is not followed. */
function claimKey(el: Element, drop: PrefDrop | null, counts: Map<string, number>): string | null {
  const slot = el.getAttribute('data-drop-placeholder');
  const rail = el.getAttribute(RAIL_ATTR);
  // Inside a placeholder, and carried by it.
  if (slot === '') return null;
  const path = slot !== null ? drop?.from?.[Number(slot)] ?? `\u0000${slot}` : rail ?? el.getAttribute(PATH_ATTR);
  const key = `${rail !== null || el.hasAttribute('data-drop-rail') ? 'rail' : 'row'}:${path}`;
  // A tab and its panel are drawn for one path.
  const n = counts.get(key) ?? 0;
  counts.set(key, n + 1);
  return `${key}#${n}`;
}
