/** How a drag out of the palette ends without a drop, and which presses start one. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { ActionButton } from '@weasel-js/ui';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { Palette } from './Palette';

afterEach(cleanup);

const pt = (x: number, buttons = 1) => ({ pointerId: 1, button: 0, buttons, clientX: x, clientY: 5 });
const panel = () => screen.getByRole('button', { name: 'Panel' });

function drawn(props: Partial<Parameters<typeof Palette>[0]> = {}) {
  const onDrag = vi.fn();
  const onDrop = vi.fn();
  const view = renderWithIcons(<Palette onDrag={onDrag} onDrop={onDrop} {...props} />);
  return { onDrag, onDrop, ...view };
}

describe('a palette drag', () => {
  it.each<[string, () => void]>([
    ['a window blur', () => { fireEvent.blur(window); }],
    ['a lost pointer', () => { fireEvent.pointerCancel(document, { pointerId: 1 }); }],
  ])('drops nothing on %s', (_, interrupt) => {
    const { onDrag, onDrop } = drawn();
    fireEvent.pointerDown(panel(), pt(5));
    fireEvent.pointerMove(document, pt(40));
    interrupt();
    expect(onDrag).toHaveBeenLastCalledWith(null);
    fireEvent.pointerUp(document, pt(60, 0));
    expect(onDrop).not.toHaveBeenCalled();
  });

  it('tells its owner it is over when the palette unmounts under it', () => {
    const { onDrag, onDrop, unmount } = drawn();
    fireEvent.pointerDown(panel(), pt(5));
    fireEvent.pointerMove(document, pt(40));
    unmount();
    expect(onDrag).toHaveBeenLastCalledWith(null);
    expect(onDrop).not.toHaveBeenCalled();
  });

  it('belongs to the finger that began it', () => {
    const { onDrag, onDrop } = drawn();
    fireEvent.pointerDown(panel(), pt(5));
    fireEvent.pointerMove(document, pt(40));
    onDrag.mockClear();
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Tab' }), { ...pt(5), pointerId: 2 });
    fireEvent.pointerMove(document, { ...pt(90), pointerId: 2 });
    expect(onDrag).not.toHaveBeenCalled();
    fireEvent.pointerUp(document, pt(50, 0));
    expect(onDrop).toHaveBeenCalledTimes(1);
    expect(onDrop).toHaveBeenCalledWith(expect.objectContaining({ x: 50, node: expect.objectContaining({ as: 'panel' }) }));
  });

  it('carries one node from its first move to the drop', () => {
    const { onDrag, onDrop } = drawn();
    fireEvent.pointerDown(panel(), pt(5));
    fireEvent.pointerMove(document, pt(40));
    fireEvent.pointerMove(document, pt(50));
    fireEvent.pointerUp(document, pt(60, 0));
    const nodes = new Set([...onDrag.mock.calls.slice(0, 2), ...onDrop.mock.calls].map(([d]) => d.node));
    expect(nodes.size).toBe(1);
  });

  it('never starts from a release the page did not see', () => {
    const { onDrag, onDrop } = drawn();
    fireEvent.pointerDown(panel(), pt(5));
    fireEvent.pointerMove(document, pt(90, 0));
    expect(onDrop).not.toHaveBeenCalled();
    expect(onDrag.mock.calls.filter(([d]) => d !== null)).toEqual([]);
  });

  it('starts from no tool that is off, nor from the tools after the rule', () => {
    const { onDrag } = drawn({ pages: false, children: <ActionButton label="Remove" onPress={() => {}} /> });
    for (const name of ['Page', 'Remove']) {
      fireEvent.pointerDown(screen.getByRole('button', { name }), pt(5));
      fireEvent.pointerMove(document, pt(90));
      fireEvent.pointerUp(document, pt(90, 0));
    }
    expect(onDrag).not.toHaveBeenCalled();
  });
});
