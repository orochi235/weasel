import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { heldPointers } from '@weasel-js/gestures';
import { useKitSetting, useLatest } from '@weasel-js/react';
import { after } from '@weasel-js/registry';
import { isTabbable, TABBABLE } from '../../../createDomFocusScope';
import { isHtmlElement } from '../../../isHtmlElement';
import type {} from '../../../kitSettings';

const CONTROLS = `${TABBABLE}, output[data-readout]`;
export function findRowControl(row: Element, serves: (node: HTMLElement) => boolean): HTMLElement | undefined {
  const controls = [...row.querySelectorAll(CONTROLS)].filter(isHtmlElement).filter(serves);
  const readout = controls.find((el) => el.matches('output[data-readout]'));
  const fields = controls.filter((el) => !el.matches('output[data-readout]')
    && !el.closest('[hidden], [inert]') && !el.matches('input[type="hidden"]'));
  return fields.find(isTabbable) ?? fields[0] ?? readout;
}

/** On a part beside the label that is the row's control, not the row's own: a slider's editable readout. */
export const ROW_READOUT_ATTR = 'data-row-readout';

/** How long keyboard focus rests on a row's control before its help opens. */
export const FOCUS_DELAY = 600;

/** Whether a described row marks itself with an ⓘ beside its label when the `help.icon` kit setting does not say. */
export const HELP_ICON = false;

/** What {@link useRowHelp} hands the help it serves. */
export interface RowHelp {
  open: boolean;
  setOpen: (open: boolean) => void;
  /** Opens or closes the help as the pointer comes and goes, leaving a focus that waits to open it waiting. */
  hover: (over: boolean) => void;
}

/**
 * A row's help with no tab stop of its own. The row is the ancestor of `cue` that `within` selects, and what
 * shares the cue's parent (the label, an auto toggle) is the row's own, but for a readout marked
 * {@link ROW_READOUT_ATTR}. The first control outside that, the first one in the tab order where there is one, is
 * described by the help's text, the element `id` names, so a screen reader reads it with the control, and the help opens when the
 * keyboard brings focus to a control in the row, so a reader with no pointer sees it. With no `within` it does
 * nothing.
 */
export function useRowHelp(cue: RefObject<HTMLElement | null>, within: string | undefined, id: string): RowHelp {
  const [open, setShown] = useState(false);
  // The focus that is waiting out the delay to open the help; closing it by any way stops the wait too.
  const pending = useRef((): void => {});
  const setOpen = useCallback((next: boolean): void => {
    if (!next) pending.current();
    setShown(next);
  }, []);
  const delay = useLatest(useKitSetting('help.focusDelayMs') ?? FOCUS_DELAY);

  useEffect(() => {
    if (within === undefined) return;
    const row = cue.current?.closest(within);
    if (!row) return;
    const ids = (el: Element): string[] =>
      (el.getAttribute('aria-describedby') ?? '').split(/\s+/).filter((x) => x !== '' && x !== id);
    let focused: Node | null = null;
    let described: Element | undefined;
    // Whether the id on `described` is this hook's: a control told the row's reason may name the help itself.
    let added = false;
    const write = (el: Element, value: string[]): void => {
      if (value.length > 0) el.setAttribute('aria-describedby', value.join(' '));
      else el.removeAttribute('aria-describedby');
      // This write's own record, so every one the observer hands on is someone else's.
      watch.takeRecords();
    };
    const release = (): void => {
      if (described && added) write(described, ids(described));
      described = undefined;
      added = false;
    };
    const own = (node: Node): boolean => {
      const el = node instanceof Element ? node : node.parentElement;
      return !!el && !!cue.current?.parentElement?.contains(el) && !el.closest(`[${ROW_READOUT_ATTR}]`);
    };
    // A row nested in this one's control, an object leaf's, has its own help: its controls are not this row's.
    const inRow = (node: Node): boolean => (node instanceof Element ? node : node.parentElement)?.closest(within) === row;
    // One of this row's controls: what the help describes, what focus opens it on, and what keeps it open.
    const serves = (node: Node): boolean => !own(node) && inRow(node);
    const describe = (): void => {
      const first = findRowControl(row, serves);
      if (first !== described) release();
      described = first;
      if (first && !first.getAttribute('aria-describedby')?.split(/\s+/).includes(id)) {
        write(first, [...ids(first), id]);
        added = true;
      }
    };
    const heard = (records: MutationRecord[]): void => {
      if (records.some((r) => r.attributeName === 'aria-describedby' && r.target === described)) added = false;
    };
    // The control is the row's children: it may arrive, leave or be replaced, become or stop being the tab stop,
    // and one that sets its own description on a later render writes over this one.
    const watch = new MutationObserver((records) => {
      heard(records);
      describe();
      if (focused && !row.contains(focused)) {
        focused = null;
        setOpen(false);
      }
    });
    watch.observe(row, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-describedby', 'tabindex', 'disabled', 'hidden', 'inert', 'href', 'style', 'class', 'type', 'open', 'controls', 'contenteditable'] });
    describe();
    // A press in the row is what brought the focus that follows it. `:focus-visible` cannot say so: a text field
    // matches it however it was focused.
    const pressed = heldPointers(row);
    const onFocus = (e: Event): void => {
      if (!serves(e.target as Node)) return;
      describe();
      if (focused || pressed.count() === 0) focused = e.target as Node;
      if (pressed.count() > 0) return;
      pending.current();
      pending.current = after(delay.current, () => setShown(true));
    };
    const onBlur = (e: Event): void => {
      const next = (e as FocusEvent).relatedTarget as Node | null;
      // Focus moving to the row's own reset or toggle, or a nested row's field, leaves this help behind.
      if (next && row.contains(next) && serves(next)) return;
      focused = null;
      setOpen(false);
    };
    row.addEventListener('focusin', onFocus);
    row.addEventListener('focusout', onBlur);
    return () => {
      heard(watch.takeRecords());
      release();
      watch.disconnect();
      pending.current();
      row.removeEventListener('focusin', onFocus);
      row.removeEventListener('focusout', onBlur);
      pressed.release();
    };
  }, [cue, within, id, delay, setOpen]);

  return { open, setOpen, hover: setShown };
}
