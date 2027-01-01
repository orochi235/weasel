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
  fireEvent.keyDown(handle, { key: 'ArrowRight' });
  expect(width()).toBeGreaterThan(initial ?? 0);
  expect(width()).toBe(Number(handle.getAttribute('aria-valuenow')));
});
