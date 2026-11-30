import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { GestureGrammarDemo } from '../GestureGrammarDemo';

beforeAll(() => {
  HTMLElement.prototype.setPointerCapture ??= () => {};
  document.elementFromPoint ??= () => null;
});
afterEach(cleanup);

const mount = () => {
  const view = render(<GestureGrammarDemo />);
  const pad = view.getByRole('application', { name: 'Gesture pad' });
  const lines = () => [...view.container.querySelectorAll('ol li')].map((li) => li.textContent ?? '').reverse();
  const at = (pointerId: number, x: number, more: object = {}) => ({ pointerId, button: 0, clientX: x, clientY: 50, ...more });
  return { pad, lines, at };
};

describe('GestureGrammarDemo', () => {
  it('builds the drag from the modifiers held at the press, as the dispatcher does', async () => {
    const { pad, lines, at } = mount();
    await act(async () => {
      fireEvent.pointerDown(pad, at(1, 50, { altKey: true }));
      fireEvent.pointerMove(pad, at(1, 90));
    });
    expect(lines()[1]).toMatch(/^\s*2pointerdown .*\+alt/);
  });

  it('follows the first pointer only, so a second touch neither restarts nor ends its press', async () => {
    const { pad, lines, at } = mount();
    await act(async () => {
      fireEvent.pointerDown(pad, at(1, 50));
      fireEvent.pointerDown(pad, at(2, 200));
      fireEvent.pointerMove(pad, at(2, 260));
      fireEvent.pointerUp(pad, at(2, 260));
    });
    expect(lines()).toHaveLength(1);
    await act(async () => { fireEvent.pointerUp(pad, at(1, 50)); });
    expect(lines()[1]).toMatch(/click/);
  });
});
