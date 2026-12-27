import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useRef, useState } from 'react';
import { ItemList } from './components/ItemList';
import { Tree } from './components/Tree';
import { walkControls } from './rowControls';

afterEach(() => { cleanup(); });

function Row() {
  const cell = useRef<HTMLDivElement | null>(null);
  const target = useRef<HTMLDivElement | null>(null);
  return (
    <div onKeyDown={(e) => { if (cell.current && target.current) walkControls(e, cell.current, target.current, false); }}>
      <div ref={target} tabIndex={-1}>row</div>
      <div ref={cell}>
        <button type="button">first</button>
        <input aria-label="name" defaultValue="abc" />
        <input aria-label="level" type="range" />
        <select aria-label="kind"><option>a</option><option>b</option></select>
        <button type="button">last</button>
      </div>
    </div>
  );
}

it('steps across the buttons of a row\'s controls with the arrows', () => {
  render(<Row />);
  screen.getByRole('button', { name: 'last' }).focus();
  fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' });
  expect(document.activeElement).toBe(screen.getByRole('combobox', { name: 'kind' }));
});

it('steps across the controls of a row in a grid, which owns the arrows itself', () => {
  render(<div role="grid"><Row /></div>);
  screen.getByRole('button', { name: 'last' }).focus();
  fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' });
  expect(document.activeElement).toBe(screen.getByRole('combobox', { name: 'kind' }));
});

it.each([
  ['a text field', () => screen.getByRole('textbox', { name: 'name' })],
  ['a slider', () => screen.getByRole('slider', { name: 'level' })],
  ['a select', () => screen.getByRole('combobox', { name: 'kind' })],
])('leaves Left and Right to %s, which edits its own value with them', (_, control) => {
  render(<Row />);
  const el = control();
  el.focus();
  for (const key of ['ArrowLeft', 'ArrowRight']) {
    const kept = fireEvent.keyDown(el, { key });
    expect(kept).toBe(true);
    expect(document.activeElement).toBe(el);
  }
});

it.each([
  ['a text field', () => screen.getByRole('textbox', { name: 'name' })],
  ['a slider', () => screen.getByRole('slider', { name: 'level' })],
  ['a select', () => screen.getByRole('combobox', { name: 'kind' })],
])('takes focus out of %s back to the row on Escape', (_, control) => {
  render(<Row />);
  control().focus();
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  expect(document.activeElement).toBe(screen.getByText('row'));
});

it.each(['altKey', 'ctrlKey', 'metaKey', 'shiftKey'])('leaves an arrow held with %s to the browser', (mod) => {
  render(<Row />);
  const last = screen.getByRole('button', { name: 'last' });
  last.focus();
  expect(fireEvent.keyDown(last, { key: 'ArrowLeft', [mod]: true })).toBe(true);
  expect(document.activeElement).toBe(last);
});

/** A control that swaps its button for another in a render of its own. */
function Swaps() {
  const [on, setOn] = useState(false);
  return on ? <a href="#on">On</a> : <button type="button" onClick={() => setOn(true)}>Off</button>;
}

it.each([
  ['a Tree', <Tree aria-label="T" nodes={[{ id: 'a', label: 'A', controls: <Swaps /> }]} />],
  ['an ItemList', <ItemList onAction={() => {}} rows={[{ id: 'a', label: 'A', trailing: <Swaps /> }]} />],
])('keeps a control that mounts with no render of its list out of the tab order, in %s', async (_, list) => {
  render(list);
  fireEvent.click(screen.getByRole('button', { name: 'Off' }));
  await waitFor(() => { expect(screen.getByRole('link', { name: 'On' })).toHaveAttribute('tabindex', '-1'); });
});
