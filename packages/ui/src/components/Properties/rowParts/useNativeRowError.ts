import { useLayoutEffect } from 'react';
import { findRowControl, ROW_READOUT_ATTR } from './rowHelp';

const description = 'aria-describedby';
const name = 'aria-labelledby';
const invalid = 'aria-invalid';

export function useNativeRowError(
  row: HTMLElement | null, label: HTMLElement | null, rowSelector: string, labelId: string, errorId: string | undefined,
): void {
  useLayoutEffect(() => {
    if (!row || !errorId) return;
    let control: HTMLElement | undefined;
    let ownsDescription = false;
    let ownsName = false;
    let ownsInvalid = false;
    const ids = (el: Element) => (el.getAttribute(description) ?? '').split(/\s+/).filter(Boolean);
    const restore = () => {
      if (!control) return;
      if (ownsDescription) {
        const remaining = ids(control).filter((id) => id !== errorId);
        if (remaining.length) control.setAttribute(description, remaining.join(' '));
        else control.removeAttribute(description);
      }
      if (ownsName && control.getAttribute(name) === labelId) control.removeAttribute(name);
      if (ownsInvalid && control.getAttribute(invalid) === 'true') control.removeAttribute(invalid);
      ownsDescription = ownsName = ownsInvalid = false;
    };
    const update = () => {
      const next = findRowControl(row, (el) => el.closest(rowSelector) === row && !label?.contains(el)
        && !el.closest(`[${ROW_READOUT_ATTR}], [data-not-the-control]`));
      if (next !== control) {
        restore();
        control = next;
      }
      if (!control) return;
      const current = ids(control);
      if (current.includes(errorId) && !ownsDescription) return;
      if (!current.includes(errorId)) {
        control.setAttribute(description, [...current, errorId].join(' '));
        ownsDescription = true;
      }
      if (!control.hasAttribute(name) && !control.hasAttribute('aria-label')) {
        control.setAttribute(name, labelId);
        ownsName = true;
      } else if (ownsName && control.hasAttribute('aria-label') && control.getAttribute(name) === labelId) {
        control.removeAttribute(name);
        ownsName = false;
      }
      if (!control.hasAttribute(invalid)) {
        control.setAttribute(invalid, 'true');
        ownsInvalid = true;
      }
    };
    update();
    const watch = new MutationObserver(update);
    watch.observe(row, {
      childList: true, subtree: true, attributes: true,
      attributeFilter: [description, name, invalid, 'aria-label', 'disabled', 'hidden', 'inert', 'tabindex', 'type'],
    });
    return () => {
      watch.disconnect();
      restore();
    };
  }, [row, label, rowSelector, labelId, errorId]);
}
