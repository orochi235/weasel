import { act, fireEvent, screen, within } from '@testing-library/react';

/** The text of the label a trigger names itself after last, when that is another element. */
function labelOf(button: HTMLElement): string | undefined {
  const last = button.getAttribute('aria-labelledby')?.trim().split(/\s+/).at(-1);
  const el = last ? document.getElementById(last) : null;
  return el && el !== button ? (el.textContent?.trim() ?? '') : undefined;
}

/** A select row's trigger, which opens its listbox: a button that says it pops one up, whose accessible name is the
 *  value then the label ("A Mode"). Where the trigger names its label element, that element must read `label` whole,
 *  so "Mode" is never a "Blend Mode" row. */
export function trigger(label: string): HTMLElement {
  const name = new RegExp(`^(?:.*\\s)?${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`);
  const found = screen
    .queryAllByRole('button', { name })
    .filter((b) => b.getAttribute('aria-haspopup') === 'listbox' && (labelOf(b) ?? label) === label);
  if (found.length !== 1) throw new Error(`trigger: ${found.length} select rows labeled "${label}"`);
  return found[0]!;
}

/** Opens a select row and chooses an option from the listbox it opened, the way a person does. */
export function pick(label: string, option: string) {
  const button = trigger(label);
  act(() => {
    fireEvent.click(button);
  });
  const id = button.getAttribute('aria-controls');
  const listbox = id ? document.getElementById(id) : null;
  if (listbox?.getAttribute('role') !== 'listbox') throw new Error(`pick: the "${label}" row opened no listbox`);
  fireEvent.click(within(listbox).getByRole('option', { name: option }));
}
