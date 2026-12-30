import { fitContentSize, sameFitSize, type ContentSize } from './fitContentSize';
import { noteFitProperty } from './fitMutations';
import { useLayoutEffect, useState } from 'react';
import { observeLaidOut } from '@weasel-js/react';

/** What a member of a {@link FitScale} measured: the largest scale its form fits its room at, and whether it prints
 *  at the scope's shared scale or at its own. */
export interface ScaleFit {
  readonly scale: number;
  readonly shared: boolean;
}

/** One element fitted by a {@link FitScale}. */
export interface ScaleMember<T extends ScaleFit> {
  readonly el: HTMLElement;
  /** An element whose size follows the member's type and not the shared scale: a change in it measures the member
   *  again, as one in `el`'s box does. */
  readonly probe?: HTMLElement;
  /** Additional boxes that independently affect the fit. */
  readonly probes?: readonly HTMLElement[];
  /** `measure` reads offset and client sizes alone, so a resize that rounds to the same px measures nothing new.
   *  Exact sizes cost a computed style for every element watched. */
  readonly wholePx?: boolean;
  /** Reads the member's room and fits a form to it, or returns null where nothing can be measured. Runs beside
   *  every other waiting member's, before any of them hears its fit, so a pass lays the page out once. */
  readonly measure: () => T | null;
  /** Hears a fit that differs from the member's last. */
  readonly onFit: (fit: T) => void;
  /** Whether two fits print the same. Defaults to equal scales and sharing. */
  readonly same?: (a: T, b: T) => boolean;
}

/** A `FitScope`'s scale stage: its members' forms are fitted by measurement, and every shared one prints at
 *  the smallest scale any of them needs, floored at `min`. */
export interface FitScale {
  /** How far the shared scale may shrink. */
  readonly min: number;
  /** Adds or replaces the member under `id` and measures it. */
  join<T extends ScaleFit>(id: string, member: ScaleMember<T>): void;
  leave(id: string): void;
}

/** How a `useFitScope` scope scales its members. */
export interface FitScaleOptions {
  /** How far the shared scale may shrink. */
  readonly min: number;
  /** The custom property the shared scale is published on, on the scope's element, for its members' CSS to read.
   *  Absent until a shared member has measured. */
  readonly property: string;
}

/** An element whose size a member's fit depends on. */
interface Watch {
  readonly el: HTMLElement;
  /** The size at the latest measurement or observation; unset where a `wholePx` measurement read ahead of one. */
  size?: ContentSize | undefined;
  /** The whole-px size a `wholePx` member was last measured at. */
  whole?: string;
  /** The shared scale in force when the size was read. */
  scale: number | null;
}

interface Entry {
  id: string;
  el: HTMLElement;
  watched: readonly Watch[];
  wholePx: boolean;
  measure: () => ScaleFit | null;
  hear: (fit: ScaleFit) => void;
  /** Makes the next fit heard even if it prints the same as the last. */
  forget: () => void;
  fit: ScaleFit | null;
  /** The document's loaded font faces when the member was last measured. */
  faces?: ReadonlySet<FontFace>;
}

/** The scale every shared fit prints at: the smallest any of them needs, never past 1 and never below `min`; null
 *  when none is shared. */
export function sharedScale(fits: Iterable<ScaleFit | null>, min: number): number | null {
  let least: number | null = null;
  for (const fit of fits) {
    if (fit?.shared) least = Math.min(least ?? 1, fit.scale);
  }
  return least === null ? null : Math.max(min, Math.min(1, least));
}

const wholeSize = ({ offsetWidth, offsetHeight, clientWidth, clientHeight }: HTMLElement): string =>
  `${offsetWidth}x${offsetHeight}/${clientWidth}x${clientHeight}`;

const sameFit = (a: ScaleFit, b: ScaleFit) => a.shared === b.shared && Math.abs(a.scale - b.scale) < 0.001;

/**
 * Fits a scope's members in batches. Every member waiting on a measurement is read in one pass and told after, so
 * a pass lays the page out once however many members it covers. A member re-measures only when it joins, when its
 * box or its probe is resized, when `min` changes, or when a font finishes loading — never because the shared scale moved.
 */
export class ScaleStage implements FitScale {
  private readonly members = new Map<string, Entry>();
  private readonly ids = new Map<Element, Set<string>>();
  private readonly dirty = new Set<string>();
  private readonly external = new Set<HTMLElement>();
  private queued = false;
  private resize: ResizeObserver | null = null;
  private host: HTMLElement | null = null;
  private fonts: FontFaceSet | undefined;
  private scale: number | null = null;
  min: number;

  constructor(
    private property: string,
    min: number,
  ) {
    this.min = min;
  }

  configure(min: number, property: string): void {
    if (property !== this.property) {
      this.clearPublishedScale();
      this.property = property;
      this.write();
    }
    if (min === this.min) return;
    this.min = min;
    // A member that sizes itself clamps its own scale to `min`, so it hears its fit again.
    for (const m of this.members.values()) m.forget();
    this.markAll();
  }

  attach(host: HTMLElement): void {
    this.host = host;
    for (const { el } of this.members.values()) {
      if (!host.contains(el)) this.external.add(el);
    }
    if (typeof ResizeObserver !== 'undefined') {
      this.resize = new ResizeObserver(this.resized);
      for (const el of this.ids.keys()) observeLaidOut(this.resize, el);
    }
    this.fonts = host.ownerDocument.fonts;
    this.fonts?.addEventListener?.('loadingdone', this.fontsLoaded);
    this.write();
  }

  detach(): void {
    this.resize?.disconnect();
    this.resize = null;
    this.fonts?.removeEventListener?.('loadingdone', this.fontsLoaded);
    this.fonts = undefined;
    this.clearPublishedScale();
    this.external.clear();
    this.host = null;
  }

  join<T extends ScaleFit>(id: string, { el, probe, probes = [], wholePx = false, measure, onFit, same = sameFit }: ScaleMember<T>): void {
    const prev = this.members.get(id);
    const elements = probe ? [el, probe, ...probes] : [el, ...probes];
    const watched = elements.map((e) => prev?.watched.find((w) => w.el === e) ?? this.watch(id, e));
    for (const w of prev?.watched ?? []) if (!watched.includes(w)) this.releaseRoom(id, w.el);
    let last: T | null = null;
    const entry: Entry = {
      id,
      el,
      watched,
      wholePx,
      measure,
      fit: null,
      hear: (fit) => {
        const next = fit as T;
        entry.fit = next;
        if (last && same(last, next)) return;
        last = next;
        onFit(next);
      },
      forget: () => {
        last = null;
      },
    };
    this.members.set(id, entry);
    if (prev && prev.el !== el) this.releaseExternal(prev.el);
    if (this.host && !this.host.contains(el) && !this.external.has(el)) {
      this.external.add(el);
      noteFitProperty(el, this.property);
      el.style.setProperty(this.property, String(this.scale ?? 1));
    }
    this.dirty.add(id);
    this.queue();
  }

  leave(id: string): void {
    const m = this.members.get(id);
    if (!m) return;
    for (const w of m.watched) this.releaseRoom(id, w.el);
    this.members.delete(id);
    this.releaseExternal(m.el);
    this.dirty.delete(id);
    this.resolve();
  }

  private releaseExternal(el: HTMLElement): void {
    if (!this.external.has(el)) return;
    for (const member of this.members.values()) if (member.el === el) return;
    this.external.delete(el);
    el.style.removeProperty(this.property);
  }

  private watch(id: string, el: HTMLElement): Watch {
    let ids = this.ids.get(el);
    if (!ids) {
      ids = new Set();
      this.ids.set(el, ids);
      if (this.resize) observeLaidOut(this.resize, el);
    }
    ids.add(id);
    return { el, scale: null };
  }

  private releaseRoom(id: string, el: Element): void {
    const ids = this.ids.get(el);
    if (!ids?.delete(id) || ids.size) return;
    this.ids.delete(el);
    this.resize?.unobserve(el);
  }

  /** Measures every member waiting on one: all reads first, then all fits heard. */
  flush(): void {
    this.queued = false;
    if (!this.dirty.size) return;
    const waiting = [...this.dirty].map((id) => this.members.get(id)).filter((m): m is Entry => !!m);
    this.dirty.clear();
    const fits = waiting.map((m) => m.measure());
    // Read while the measurements have the layout fresh, before any member hears its fit and writes.
    const faces = this.loadedFaces();
    const sizes = new Map<HTMLElement, ContentSize>();
    for (const m of waiting) {
      m.faces = faces;
      for (const w of m.watched) {
        w.scale = this.scale;
        if (m.wholePx) {
          const whole = wholeSize(w.el);
          if (whole !== w.whole) w.size = undefined;
          w.whole = whole;
          continue;
        }
        let size = sizes.get(w.el);
        if (!size) {
          size = fitContentSize(w.el);
          sizes.set(w.el, size);
        }
        w.size = size;
      }
    }
    waiting.forEach((m, i) => {
      if (this.members.get(m.id) !== m) return;
      const fit = fits[i];
      // A member that can no longer be measured, as when it is hidden, holds the shared scale no longer.
      if (fit) m.hear(fit);
      else m.fit = null;
    });
    this.resolve();
  }

  private resolve(): void {
    const shared = sharedScale([...this.members.values()].map((m) => m.fit), this.min);
    // Rounded down, so the published scale still fits, and never below the floor.
    const next = shared === null ? null : Math.max(this.min, Math.floor(shared * 1000 + 1e-9) / 1000);
    if (next === this.scale) return;
    this.scale = next;
    this.write();
  }

  private write(): void {
    const el = this.host;
    if (!el) return;
    noteFitProperty(el, this.property);
    if (this.scale === null) el.style.removeProperty(this.property);
    else el.style.setProperty(this.property, String(this.scale));
    // An external member can inherit a different scope's scale, even when this scope has nothing to shrink.
    const value = String(this.scale ?? 1);
    for (const member of this.external) {
      noteFitProperty(member, this.property);
      member.style.setProperty(this.property, value);
    }
  }

  private clearPublishedScale(): void {
    this.host?.style.removeProperty(this.property);
    for (const member of this.external) member.style.removeProperty(this.property);
  }

  private queue(): void {
    if (this.queued) return;
    this.queued = true;
    queueMicrotask(() => this.flush());
  }

  private markAll(): void {
    for (const id of this.members.keys()) this.dirty.add(id);
    this.queue();
  }

  private loadedFaces(): ReadonlySet<FontFace> | undefined {
    if (!this.fonts?.forEach) return undefined;
    const loaded = new Set<FontFace>();
    this.fonts.forEach((face) => {
      if (face.status === 'loaded') loaded.add(face);
    });
    return loaded;
  }

  /** Measures the members no measurement has read since the last face loaded: a probe can report a new face before
   *  the document says its fonts are done. */
  private readonly fontsLoaded = (): void => {
    const faces = this.loadedFaces();
    for (const [id, m] of this.members) {
      if (faces && m.faces?.size === faces.size && [...faces].every((face) => m.faces?.has(face))) continue;
      this.dirty.add(id);
      // A face can move a box by less than the whole pixels a measurement reads. Observing it again makes sure of
      // an observation after this measurement, which then needs no other. Chromium ignores a second `observe` alone.
      for (const w of m.watched) {
        this.resize?.unobserve(w.el);
        if (this.resize) observeLaidOut(this.resize, w.el);
        if (m.wholePx) w.size = undefined;
      }
    }
    this.queue();
  };

  private readonly resized = (entries: ResizeObserverEntry[]): void => {
    let now = false;
    for (const entry of entries) {
      const ids = this.ids.get(entry.target);
      if (!ids) continue;
      const size = entry.contentRect;
      for (const id of ids) {
        const member = this.members.get(id);
        const watched = member?.watched;
        const w = watched?.find(({ el }) => el === entry.target);
        if (!w) continue;
        // A first observation, or one after a font loads, usually reports a size already measured at.
        const covered = member!.wholePx && !w.size ? w.whole === wholeSize(w.el) : sameFitSize(w.size, size);
        if (!covered) {
          this.dirty.add(id);
          now ||= w === watched![0] || w.scale === this.scale;
        }
        w.scale = this.scale;
        w.size = size;
      }
    }
    // Spacing in ems moves a probe with the shared scale. Its new fit may move the scale again, which this
    // delivery would report as a ResizeObserver loop.
    if (now) this.flush();
    else if (this.dirty.size) setTimeout(() => this.flush(), 0);
  };
}

/** The scale stage a `useFitScope` scope runs while given `options`, or null. */
export function useScaleStage(host: HTMLElement | null, options: FitScaleOptions | undefined): ScaleStage | null {
  const min = options?.min;
  const property = options?.property;
  const create = () => (options ? new ScaleStage(options.property, options.min) : null);
  const [stage, setStage] = useState(create);
  if ((options !== undefined) !== (stage !== null)) setStage(create);
  useLayoutEffect(() => {
    if (!stage || !host) return;
    stage.attach(host);
    return () => stage.detach();
  }, [stage, host]);
  useLayoutEffect(() => {
    if (stage && min !== undefined && property !== undefined) stage.configure(min, property);
  }, [stage, min, property]);
  // Members join in their own layout effects, which run before this one, so a commit's members are all measured
  // here in one pass, before paint.
  useLayoutEffect(() => stage?.flush());
  return stage;
}
