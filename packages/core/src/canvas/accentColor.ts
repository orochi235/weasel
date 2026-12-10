import { watchColorScheme } from '@weasel-js/react';
import { useMemo, type RefObject } from 'react';

/** The accent canvas chrome paints in when the element sits under no theme. */
export const FALLBACK_ACCENT = '#4c8dff';

/** Read the color custom property `name` off `el`, where the theme cascade lands on a canvas. */
export function chromeColorOf(el: Element | null | undefined, name: `--${string}`, fallback: string): string {
  if (!el || typeof getComputedStyle !== 'function') return fallback;
  return getComputedStyle(el).getPropertyValue(name).trim() || fallback;
}

/** Read `--wzl-accent` off `el`, where the theme cascade lands on a canvas. */
export function accentColorOf(el: Element | null | undefined): string {
  return chromeColorOf(el, '--wzl-accent', FALLBACK_ACCENT);
}

/** Attributes that restyle nothing a theme reads, though they may change each frame: size, state for assistive tech. */
const INERT_ATTRIBUTE = /^(width|height|title|tabindex|aria-.*)$/;

/** Custom properties the canvas writes inline on itself as it resizes. */
const SURFACE_SIZE = /^--wzl-surface-(width|height)$/;

/** What an inline `style` attribute says that a color can depend on: the custom properties it sets,
 *  other than the canvas's own size, and its `color-scheme`, which `light-dark()` follows. */
function themeDeclarationsOf(style: string | null): string {
  return (style ?? '').split(';').map((d) => d.trim()).filter((d) => {
    const name = d.slice(0, d.indexOf(':')).trim();
    return (name.startsWith('--') && !SURFACE_SIZE.test(name)) || name === 'color-scheme';
  }).join(';');
}

/** Whether `r`, on an element the canvas sits under, can change a color read off it: any attribute a
 *  selector could match, and an inline `style` only where `themeDeclarationsOf` it changed, so a
 *  transform written each frame does not. */
function themeChanged(r: MutationRecord): boolean {
  const name = r.attributeName;
  if (name === null) return false;
  if (name === 'style') return themeDeclarationsOf(r.oldValue) !== themeDeclarationsOf((r.target as Element).getAttribute('style'));
  return !INERT_ATTRIBUTE.test(name);
}

const isSheet = (n: Node): boolean => n.nodeName === 'STYLE' || n.nodeName === 'LINK';

/** Whether `r` added, removed, rewrote or repointed a stylesheet. */
function sheetChanged(r: MutationRecord): boolean {
  if (r.type === 'characterData') return r.target.parentNode !== null && isSheet(r.target.parentNode);
  if (isSheet(r.target)) return true;
  return [...r.addedNodes, ...r.removedNodes].some(isSheet);
}

/** `el` and every element its styles inherit from, up through the host of each shadow root it sits in. */
function themeScopeOf(el: Element): Element[] {
  const out: Element[] = [];
  for (let node: Element | null = el; node; ) {
    out.push(node);
    const up: Node | null = (node as HTMLElement | SVGElement).assignedSlot ?? node.parentNode;
    node = up instanceof Element ? up : up instanceof ShadowRoot ? up.host : null;
  }
  return out;
}

const sameNodes = (a: readonly Node[], b: readonly Node[]): boolean =>
  a.length === b.length && a.every((n, i) => n === b[i]);

const ATTRS: MutationObserverInit = { attributes: true, attributeOldValue: true };
const SHEETS: MutationObserverInit = {
  childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['href', 'media', 'disabled'],
};

/**
 * Hear that the colors read off an element may have changed: an attribute a selector could match
 * changing on it or anything above it, a custom property or `color-scheme` set in an inline `style` there, a
 * `<style>` or `<link>` added, removed, rewritten or repointed in `<head>` or in a shadow root it sits in,
 * the element itself replaced or moved under other ancestors, or the system color scheme flipping.
 * `el` is reread at each change to the document's tree; while it answers none, the whole document's
 * attributes are watched. Not heard: a rule changed through the CSSOM (`insertRule`, `adoptedStyleSheets`)
 * and a `<link>` finishing its load. Returns the stop.
 */
export function watchThemeOf(el: () => Element | null | undefined, fn: () => void): () => void {
  if (typeof MutationObserver !== 'function' || typeof document === 'undefined') return () => {};
  // The element's scope, or null while there is no element and the whole document is watched.
  let scope: Element[] | null = null;
  let watching = false;
  const attrs = new MutationObserver((records) => {
    const was = scope;
    const moved = rescope();
    const within = new Set<Node>(was ?? scope ?? [document.documentElement]);
    if (moved || records.some((r) => within.has(r.target) && themeChanged(r))) fn();
  });
  const tree = new MutationObserver((records) => {
    if (rescope() || records.some(sheetChanged)) fn();
  });
  /** Watch the scope `el()` answers now; whether it differs from the one watched, so colors may have changed. */
  function rescope(): boolean {
    const target = el() ?? null;
    const next = target ? themeScopeOf(target) : null;
    if (watching && (next === null ? scope === null : scope !== null && sameNodes(next, scope))) return false;
    watching = true;
    const was = scope;
    scope = next;
    attrs.disconnect();
    tree.disconnect();
    if (scope) for (const node of scope) attrs.observe(node, ATTRS);
    else attrs.observe(document.documentElement, { ...ATTRS, subtree: true });
    tree.observe(document.documentElement, { childList: true, subtree: true });
    if (document.head) tree.observe(document.head, SHEETS);
    for (const node of scope ?? []) if (node.parentNode instanceof ShadowRoot) tree.observe(node.parentNode, SHEETS);
    return was !== null || scope !== null;
  }
  rescope();
  const stopScheme = watchColorScheme(fn);
  return () => {
    attrs.disconnect();
    tree.disconnect();
    stopScheme();
  };
}

/** The color `name` on the element `ref` holds, read when asked, and how to hear it may have changed. */
export function useChromeColor(
  ref: RefObject<Element | null>, name: `--${string}`, fallback: string,
): { read: () => string; changed: (fn: () => void) => () => void } {
  return useMemo(() => ({
    read: () => chromeColorOf(ref.current, name, fallback),
    changed: (fn: () => void) => watchThemeOf(() => ref.current, fn),
  }), [ref, name, fallback]);
}
