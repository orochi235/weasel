import { type RefObject, useCallback, useId, useMemo, useSyncExternalStore } from 'react';
import { createPart } from '@weasel-js/registry';

/** How the parts of a field beside its input are named after the input's `<label>`s: by reference to them, the browser
 *  computing their text, or where a label wraps the field, and so holds those parts too, by a reading of its text. */
export type NativeLabel =
  | { labelledBy: string; text?: undefined; wraps?: undefined }
  /** `wraps`: a label holds the field itself, so the input's own name, computed from it, would take in the field's
   *  parts; `text` is the clean reading to give it. */
  | { labelledBy?: undefined; text: string; wraps: boolean };

/** Options for {@link useNativeLabel}. */
export interface NativeLabelOptions {
  /** Read every label as text, as for a part named `Clear <label>`, where a label outside the field would be named by
   *  reference. */
  asText?: boolean;
  /** The field, whose own content a label wrapped around it leaves out of the reading. Default: the input's parent. */
  frame?: RefObject<Element | null>;
}

/** The attributes the text reading of a wrapping label turns on, beside its text and children. */
const READ_ATTRS = ['alt', 'aria-label', 'aria-hidden', 'hidden', 'style', 'class'];

/** Whether `el` is left out of an accessible name: hidden from everyone, or from assistive technology. */
function unnamed(el: Element): boolean {
  if (el.getAttribute('aria-hidden') === 'true' || el.hasAttribute('hidden')) return true;
  const style = el.ownerDocument.defaultView?.getComputedStyle(el);
  return style?.display === 'none' || style?.visibility === 'hidden';
}

/** Whether `el` lays out as a block of its own, so its text is a word apart from its neighbors'. */
function block(el: Element): boolean {
  const display = el.ownerDocument.defaultView?.getComputedStyle(el).display ?? '';
  return display !== '' && !display.startsWith('inline') && display !== 'contents';
}

/** The words `node` contributes to a name, less what is drawn in `frame`. */
function words(node: Node, frame: Element | null, out: string[], includeHidden = false): void {
  if (frame?.contains(node)) return;
  if (node.nodeType === 3 /* TEXT_NODE */) {
    out.push(node.nodeValue ?? '');
    return;
  }
  if (node.nodeType !== 1 /* ELEMENT_NODE */) return;
  const el = node as Element;
  if (!includeHidden && unnamed(el)) return;
  if (el.tagName === 'BR') {
    out.push(' ');
    return;
  }
  const apart = block(el);
  if (apart) out.push(' ');
  const own = el.getAttribute('aria-label')?.trim();
  if (own) out.push(own);
  else if (el.tagName === 'IMG') out.push(el.getAttribute('alt') ?? '');
  else for (const child of el.childNodes) words(child, frame, out, includeHidden);
  if (apart) out.push(' ');
}

/** What the `<label>`s of `input` read, less what is drawn in `frame`. */
function labelText(labels: readonly HTMLLabelElement[], frame: Element | null): string {
  const out: string[] = [];
  for (const label of labels) {
    for (const child of label.childNodes) words(child, frame, out);
    out.push(' ');
  }
  return out.join('').replace(/\s+/g, ' ').trim();
}

/** The `<label>`s naming `input` as the browser finds them now. */
const labelsOf = (input: HTMLInputElement): HTMLLabelElement[] => [...(input.labels ?? [])];

/** One observer per document or shadow root, for which `<label>` names which input: insertions, removals, and a
 *  label's `for` or an input's `id` changing. Attached only while some field listens. */
const labelSetOf = createPart((root: Node) => {
  // Each registration is its own entry, so one field leaving never removes another's, though both pass one function.
  const listeners = new Set<{ changed: () => void }>();
  let watch: MutationObserver | null = null;
  return (changed: () => void): (() => void) => {
    const entry = { changed };
    listeners.add(entry);
    if (watch === null) {
      watch = new MutationObserver(() => {
        for (const listener of [...listeners]) listener.changed();
      });
      watch.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['for', 'id'] });
    }
    return () => {
      listeners.delete(entry);
      if (listeners.size === 0) {
        watch?.disconnect();
        watch = null;
      }
    };
  };
});

/** Calls `changed` whenever what names `input`'s parts may have changed, minting ids from `prefix` on labels outside
 *  the field that have none unless every label is read `asText`; returns the unsubscribe. */
function followLabels(
  input: RefObject<HTMLInputElement | null>, prefix: string, asText: boolean, changed: () => void,
): () => void {
  const el = input.current;
  if (el === null) return () => {};
  const content = new MutationObserver(changed);
  const follow = () => {
    content.disconnect();
    const labels = labelsOf(el);
    const byText = asText || labels.some((label) => label.contains(el));
    labels.forEach((label, i) => {
      // The browser follows what a label referenced by id reads; a reading of text is followed here.
      if (byText) content.observe(label, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: READ_ATTRS });
      else if (label.id === '') label.id = `${prefix}label${i}`;
    });
  };
  follow();
  const leave = labelSetOf(el.getRootNode())(() => {
    follow();
    changed();
  });
  changed();
  return () => {
    leave();
    content.disconnect();
  };
}

/**
 * How the parts of `input`'s field are named after its `<label>`s, followed as the labels change, come, go, or are
 * retargeted; null while not `wanted`, as for an input something else names, or while no label names it. Labels
 * outside the field are named by reference, an id minted for one that has none; a label wrapped around the field holds
 * the field's own parts, so then the labels' text is read instead, less anything in the `frame`.
 */
export function useNativeLabel(
  input: RefObject<HTMLInputElement | null>, wanted: boolean, { asText = false, frame }: NativeLabelOptions = {},
): NativeLabel | null {
  const prefix = useId();
  const subscribe = useCallback(
    (changed: () => void) => (wanted ? followLabels(input, prefix, asText, changed) : () => {}),
    [input, wanted, prefix, asText],
  );
  // The snapshot is a string, so it compares by content: `ref:` and the ids, or `text:` and the reading.
  const read = (): string => {
    const el = input.current;
    if (!wanted || el === null) return '';
    const labels = labelsOf(el);
    if (labels.length === 0) return '';
    // A label with no id yet is read as text until the subscription gives it one.
    const wraps = labels.some((label) => label.contains(el));
    if (asText || wraps || labels.some((label) => label.id === '')) {
      return `${wraps ? 'wrap' : 'text'}:${labelText(labels, frame?.current ?? el.parentElement)}`;
    }
    return `ref:${labels.map((label) => label.id).join(' ')}`;
  };
  const snapshot = useSyncExternalStore(subscribe, read, () => '');
  return useMemo(() => {
    if (snapshot.startsWith('ref:')) return { labelledBy: snapshot.slice(4) };
    if (snapshot.startsWith('text:')) return { text: snapshot.slice(5), wraps: false };
    if (snapshot.startsWith('wrap:')) return { text: snapshot.slice(5), wraps: true };
    return null;
  }, [snapshot]);
}

/** The element `id` names in `root`, a document, a shadow root, or a detached tree. */
function byId(root: Node, id: string): Element | null {
  const scope = root as Partial<Document> & Node;
  if (typeof scope.getElementById === 'function') return scope.getElementById(id);
  return root.nodeType === 1 ? (root as Element).querySelector(`[id="${id.replace(/["\\]/g, '\\$&')}"]`) : null;
}

/**
 * What the elements an `aria-labelledby` list names read, in `node`'s document or shadow root, followed as they change,
 * come or go; '' while `ids` is undefined or names nothing. For a part named after a field's label by its text.
 */
export function useLabelledByText(node: RefObject<Element | null>, ids: string | undefined): string {
  const subscribe = useCallback((changed: () => void) => followLabelledBy(node, ids, changed), [node, ids]);
  const read = (): string => {
    const el = node.current;
    if (el === null || ids === undefined) return '';
    const root = el.getRootNode();
    const out: string[] = [];
    for (const id of ids.split(/\s+/)) {
      const label = id === '' ? null : byId(root, id);
      if (label) words(label, null, out, unnamed(label));
      out.push(' ');
    }
    return out.join('').replace(/\s+/g, ' ').trim();
  };
  return useSyncExternalStore(subscribe, read, () => '');
}

/**
 * Whether any element an `aria-labelledby` list names is in `node`'s document or shadow root, followed as elements
 * come, go, or change id; false while `ids` is undefined or names nothing there. A list that names nothing leaves the
 * accessible name to `aria-label`.
 */
export function useLabelledByResolves(node: RefObject<Element | null>, ids: string | undefined): boolean {
  const subscribe = useCallback((changed: () => void) => followIds(node, ids, changed), [node, ids]);
  const read = (): boolean => {
    const el = node.current;
    if (el === null || ids === undefined) return false;
    const root = el.getRootNode();
    return ids.split(/\s+/).some((id) => id !== '' && byId(root, id) !== null);
  };
  return useSyncExternalStore(subscribe, read, () => false);
}

/** Calls `changed` whenever an element in `node`'s root comes, goes, or changes id, while `ids` names any; returns the
 *  unsubscribe. */
function followIds(node: RefObject<Element | null>, ids: string | undefined, changed: () => void): () => void {
  const el = node.current;
  if (el === null || ids === undefined) return () => {};
  const leave = labelSetOf(el.getRootNode())(changed);
  changed();
  return leave;
}

function followLabelledBy(node: RefObject<Element | null>, ids: string | undefined, changed: () => void): () => void {
  const el = node.current;
  if (el === null || ids === undefined) return () => {};
  const root = el.getRootNode();
  const content = new MutationObserver(changed);
  const follow = () => {
    content.disconnect();
    for (const id of ids.split(/\s+/)) {
      const label = id === '' ? null : byId(root, id);
      if (label) content.observe(label, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: READ_ATTRS });
    }
  };
  follow();
  const leave = labelSetOf(root)(() => {
    follow();
    changed();
  });
  changed();
  return () => {
    leave();
    content.disconnect();
  };
}
