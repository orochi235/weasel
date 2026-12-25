import { type RefObject, useCallback, useId, useMemo, useSyncExternalStore } from 'react';
import { createPart } from '@weasel-js/registry';
import type { SteppedField } from './stepperLabels';

/** How a field's steppers are named after the input's `<label>`s: by reference to them, the browser computing their
 *  text, or where a label wraps the field, and so holds the steppers too, by a reading of its text. */
export type NativeLabel = { labelledBy: string; text?: undefined } | { labelledBy?: undefined; text: string };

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
function words(node: Node, frame: Element | null, out: string[]): void {
  if (frame?.contains(node)) return;
  if (node.nodeType === 3 /* TEXT_NODE */) {
    out.push(node.nodeValue ?? '');
    return;
  }
  if (node.nodeType !== 1 /* ELEMENT_NODE */) return;
  const el = node as Element;
  if (unnamed(el)) return;
  if (el.tagName === 'BR') {
    out.push(' ');
    return;
  }
  const apart = block(el);
  if (apart) out.push(' ');
  const own = el.getAttribute('aria-label')?.trim();
  if (own) out.push(own);
  else if (el.tagName === 'IMG') out.push(el.getAttribute('alt') ?? '');
  else for (const child of el.childNodes) words(child, frame, out);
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

/** Calls `changed` whenever what names `input`'s steppers may have changed, minting ids from `prefix` on labels outside
 *  the field that have none; returns the unsubscribe. */
function followLabels(input: RefObject<HTMLInputElement | null>, prefix: string, changed: () => void): () => void {
  const el = input.current;
  if (el === null) return () => {};
  const content = new MutationObserver(changed);
  const follow = () => {
    content.disconnect();
    const labels = labelsOf(el);
    const wraps = labels.some((label) => label.contains(el));
    labels.forEach((label, i) => {
      // The browser follows what a label referenced by id reads; a reading of text is followed here.
      if (wraps) content.observe(label, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: READ_ATTRS });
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
 * How `input`'s steppers are named after its `<label>`s, followed as the labels change, come, go, or are retargeted;
 * null while not `wanted`, as for an input something else names, or while no label names it. Labels outside the
 * field are named by reference, an id minted for one that has none; a label wrapped around the field holds the
 * field's own buttons, so then the labels' text is read instead, less anything in the input's own parent.
 */
export function useNativeLabel(input: RefObject<HTMLInputElement | null>, wanted: boolean): NativeLabel | null {
  const prefix = useId();
  const subscribe = useCallback((changed: () => void) => (wanted ? followLabels(input, prefix, changed) : () => {}), [input, wanted, prefix]);
  // The snapshot is a string, so it compares by content: `ref:` and the ids, or `text:` and the reading.
  const read = (): string => {
    const el = input.current;
    if (!wanted || el === null) return '';
    const labels = labelsOf(el);
    if (labels.length === 0) return '';
    // A label with no id yet is read as text until the subscription gives it one.
    if (labels.some((label) => label.contains(el) || label.id === '')) return `text:${labelText(labels, el.parentElement)}`;
    return `ref:${labels.map((label) => label.id).join(' ')}`;
  };
  const snapshot = useSyncExternalStore(subscribe, read, () => '');
  return useMemo(() => {
    if (snapshot.startsWith('ref:')) return { labelledBy: snapshot.slice(4) };
    if (snapshot.startsWith('text:')) return { text: snapshot.slice(5) };
    return null;
  }, [snapshot]);
}

/** Whom a field's steppers name, given what names its input: `aria-labelledby`, else `aria-label`, else its labels. */
export function steppedField(labelledBy: string | undefined, ariaLabel: string | undefined, native: NativeLabel | null): SteppedField {
  if (labelledBy) return { labelledBy };
  if (ariaLabel) return { fieldLabel: ariaLabel };
  if (native?.labelledBy) return { labelledBy: native.labelledBy };
  return { fieldLabel: native?.text ?? '' };
}
