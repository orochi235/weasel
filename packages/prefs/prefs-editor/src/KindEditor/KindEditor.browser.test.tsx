import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { KindEditor } from './KindEditor';

afterEach(cleanup);

it('keeps the attributes splitter and pane width in sync in a narrow editor', () => {
  renderWithIcons(<div style={{ width: 760, height: 600 }}><KindEditor /></div>);
  const handle = screen.getByRole('separator', { name: 'Resize attributes' });
  const pane = handle.previousElementSibling;
  const width = () => pane?.getBoundingClientRect().width;
  const initial = width();
  expect(width()).toBe(Number(handle.getAttribute('aria-valuenow')));
  const { left, top } = handle.getBoundingClientRect();
  const press = { pointerId: 1, button: 0, buttons: 1, clientX: left + 1, clientY: top + 5 };
  fireEvent.pointerDown(handle, press);
  fireEvent.pointerMove(document, { ...press, clientX: press.clientX + 30 });
  fireEvent.pointerUp(document, { ...press, buttons: 0, clientX: press.clientX + 30 });
  expect(width()).toBeGreaterThan(initial ?? 0);
  expect(width()).toBe(Number(handle.getAttribute('aria-valuenow')));
  const editor = handle.parentElement;
  expect(editor?.scrollWidth).toBe(editor?.clientWidth);
});
