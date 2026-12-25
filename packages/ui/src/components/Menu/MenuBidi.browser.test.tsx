import '@weasel-js/theme/tokens.css';
import type { MenuEntry } from '@weasel-js/menu';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { OpenPanels } from '@weasel-js/ui/testing/contextMenu';

// Where bidi puts a neutral character is layout, which jsdom does not do.

afterEach(cleanup);

/** The left edge of the character at `index` of `text` inside `el`. */
function leftOf(el: Element, text: string): (index: number) => number {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let node: Node | null = walker.nextNode();
  while (node && node.textContent !== text) node = walker.nextNode();
  if (!node) throw new Error(`no text node '${text}' in ${el.outerHTML}`);
  const found = node;
  return (index) => {
    const range = document.createRange();
    range.setStart(found, index);
    range.setEnd(found, index + 1);
    return range.getBoundingClientRect().left;
  };
}

function openRtl(entries: MenuEntry[]) {
  render(<OpenPanels open={{ seq: 1, entries, client: { x: 300, y: 60 }, source: 'keyboard', dir: 'rtl' }} close={() => {}} />);
}

it.each(['⌘]', 'Ctrl+]', '⌘['])('draws the shortcut %s left to right in a right-to-left menu', (shortcut) => {
  openRtl([
    { kind: 'item', key: 'a', label: 'הבא קדימה', shortcut, run: () => {} },
    { kind: 'submenu', key: 'b', label: 'עוד', shortcut, entries: [{ kind: 'item', key: 'c', label: 'C', run: () => {} }] },
  ]);
  for (const row of screen.getAllByRole('menuitem')) {
    const left = leftOf(row, shortcut);
    for (let i = 1; i < shortcut.length; i++) expect(left(i)).toBeGreaterThan(left(i - 1));
  }
});

it.each(['#ff0000', '#336699'])('draws the hex %s with its # first in a right-to-left menu', (hex) => {
  openRtl([{ kind: 'color', key: 'fill', label: 'מילוי', value: hex, set: () => {} }]);
  const left = leftOf(screen.getByRole('menuitem'), hex);
  expect(left(0)).toBeLessThan(left(1));
});
