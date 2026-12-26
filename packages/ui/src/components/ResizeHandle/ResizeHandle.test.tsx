import { describe, it, expect, vi } from 'vitest';
import { useState } from 'react';
import { act, render, fireEvent } from '@testing-library/react';
import { renderThenAbandon } from '@weasel-js/react/testing/abandonRender';
import { describeEditProtocol } from '../../testing/describeEditProtocol.fixtures';
import { ResizeHandle } from './ResizeHandle';

const splitter = () => document.querySelector<HTMLElement>('[role="separator"]')!;

function setup(props: Partial<React.ComponentProps<typeof ResizeHandle>> = {}) {
  const onInput = vi.fn();
  const onChange = vi.fn();
  const onCancel = vi.fn();
  const { container } = render(
    <ResizeHandle
      value={260}
      min={200}
      max={600}
      onInput={onInput}
      onChange={onChange}
      onCancel={onCancel}
      aria-label="Resize sidebar"
      {...props}
    />,
  );
  const handle = container.querySelector<HTMLElement>('[role="separator"]')!;
  return { handle, onInput, onChange, onCancel };
}

describeEditProtocol<number>('ResizeHandle', {
  value: 260,
  render: (value, { onInput, onChange, onCancel }) => (
    <ResizeHandle value={value} min={200} max={600} onInput={onInput!} onChange={onChange} onCancel={onCancel} aria-label="Resize sidebar" />
  ),
  drawn: () => splitter().getAttribute('aria-valuenow'),
  holds: false,
  drag: {
    target: splitter,
    from: { clientX: 500, clientY: 0 }, to: { clientX: 540, clientY: 0 }, past: { clientX: 580, clientY: 0 },
  },
  key: { target: splitter, key: 'ArrowRight' },
});

describe('ResizeHandle', () => {
  it('exposes the splitter value range to assistive tech', () => {
    const { handle } = setup();
    expect(handle.getAttribute('aria-orientation')).toBe('vertical');
    expect(handle.getAttribute('aria-valuenow')).toBe('260');
    expect(handle.getAttribute('aria-valuemin')).toBe('200');
    expect(handle.getAttribute('aria-valuemax')).toBe('600');
    expect(handle.tabIndex).toBe(0);
  });

  it('reports the size implied by the pointer offset', () => {
    const { handle, onInput } = setup();
    fireEvent.pointerDown(handle, { button: 0, clientX: 500 });
    fireEvent.pointerMove(handle, { clientX: 540 });
    expect(onInput).toHaveBeenLastCalledWith(300);
  });

  it('drags with the committed props, not an abandoned render\'s', () => {
    const committed = { onInput: vi.fn(), onChange: vi.fn(), max: 600 };
    const abandoned = { onInput: vi.fn(), onChange: vi.fn(), max: 280 };
    renderThenAbandon(committed, abandoned, (p) => (
      <ResizeHandle value={260} min={200} aria-label="Resize sidebar" {...p} />
    ));
    const handle = document.querySelector<HTMLElement>('[role="separator"]')!;
    fireEvent.pointerDown(handle, { button: 0, clientX: 500 });
    fireEvent.pointerMove(handle, { clientX: 540 });
    fireEvent.pointerUp(handle, { clientX: 540 });
    expect(abandoned.onInput).not.toHaveBeenCalled();
    expect(abandoned.onChange).not.toHaveBeenCalled();
    expect(committed.onInput).toHaveBeenLastCalledWith(300);
    expect(committed.onChange).toHaveBeenCalledWith(300);
  });

  it('measures every move against the size the drag started at, not the size it has reached', () => {
    const onInput = vi.fn();
    function Host() {
      const [value, setValue] = useState(260);
      return (
        <ResizeHandle
          value={value}
          min={200}
          max={600}
          onInput={(next) => { onInput(next); setValue(next); }}
          aria-label="Resize sidebar"
        />
      );
    }
    const { container } = render(<Host />);
    const handle = container.querySelector<HTMLElement>('[role="separator"]')!;
    fireEvent.pointerDown(handle, { button: 0, clientX: 500 });
    fireEvent.pointerMove(handle, { clientX: 520 });
    fireEvent.pointerMove(handle, { clientX: 540 });
    expect(onInput).toHaveBeenLastCalledWith(300);
  });

  it('grows toward the start of the axis when inverted', () => {
    const { handle, onInput } = setup({ invert: true });
    fireEvent.pointerDown(handle, { button: 0, clientX: 500 });
    fireEvent.pointerMove(handle, { clientX: 460 });
    expect(onInput).toHaveBeenLastCalledWith(300);
  });

  it('clamps to the bounds', () => {
    const { handle, onInput } = setup();
    fireEvent.pointerDown(handle, { button: 0, clientX: 500 });
    fireEvent.pointerMove(handle, { clientX: 5000 });
    expect(onInput).toHaveBeenLastCalledWith(600);
    fireEvent.pointerMove(handle, { clientX: 0 });
    expect(onInput).toHaveBeenLastCalledWith(200);
  });

  it('snaps fractional pointer coordinates to the step grid', () => {
    const { handle, onInput, onChange } = setup();
    fireEvent.pointerDown(handle, { button: 0, clientX: 500.9453125 });
    fireEvent.pointerMove(handle, { clientX: 540.2 });
    expect(onInput).toHaveBeenLastCalledWith(299);
    fireEvent.pointerUp(handle, { clientX: 540.2 });
    expect(onChange).toHaveBeenLastCalledWith(299);
  });

  it('honors a fractional step', () => {
    const { handle, onInput } = setup({ step: 0.5 });
    fireEvent.pointerDown(handle, { button: 0, clientX: 500 });
    fireEvent.pointerMove(handle, { clientX: 540.4 });
    expect(onInput).toHaveBeenLastCalledWith(300.5);
  });

  it('lets the bounds beat the step grid', () => {
    const { handle, onInput } = setup({ min: 205, max: 595, step: 10 });
    fireEvent.pointerDown(handle, { button: 0, clientX: 500 });
    fireEvent.pointerMove(handle, { clientX: 5000 });
    expect(onInput).toHaveBeenLastCalledWith(595);
    fireEvent.pointerMove(handle, { clientX: 0 });
    expect(onInput).toHaveBeenLastCalledWith(205);
  });

  it('takes focus on a press, so the arrow keys fine-tune the size it was dragged to', () => {
    const field = document.body.appendChild(document.createElement('input'));
    field.focus();
    const { handle, onInput } = setup();
    fireEvent.pointerDown(handle, { button: 0, clientX: 500 });
    fireEvent.pointerUp(handle, { clientX: 500 });
    expect(document.activeElement).toBe(handle);
    field.remove();
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
    expect(onInput).toHaveBeenLastCalledWith(261);
  });

  it('ignores moves that did not start with a drag', () => {
    const { handle, onInput } = setup();
    fireEvent.pointerMove(handle, { clientX: 540 });
    expect(onInput).not.toHaveBeenCalled();
  });

  it('ignores non-primary buttons', () => {
    const { handle, onInput } = setup();
    fireEvent.pointerDown(handle, { button: 2, clientX: 500 });
    fireEvent.pointerMove(handle, { clientX: 540 });
    expect(onInput).not.toHaveBeenCalled();
  });

  it('commits once on pointer up', () => {
    const { handle, onChange } = setup();
    fireEvent.pointerDown(handle, { button: 0, clientX: 500 });
    fireEvent.pointerMove(handle, { clientX: 520 });
    fireEvent.pointerMove(handle, { clientX: 540 });
    fireEvent.pointerUp(handle, { clientX: 540 });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(300);
  });

  it('steps with the arrow keys and commits each step', () => {
    const { handle, onInput, onChange } = setup({ step: 4 });
    fireEvent.keyDown(handle, { key: 'ArrowRight' });
    expect(onInput).toHaveBeenLastCalledWith(264);
    fireEvent.keyDown(handle, { key: 'ArrowLeft', shiftKey: true });
    expect(onInput).toHaveBeenLastCalledWith(220);
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('reports nothing for a key that leaves the size where it is', () => {
    const { handle, onInput, onChange } = setup({ value: 600 });
    fireEvent.keyDown(handle, { key: 'ArrowRight' });
    fireEvent.keyDown(handle, { key: 'End' });
    expect(onInput).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('flips arrow direction when inverted', () => {
    const { handle, onInput } = setup({ invert: true, step: 4 });
    fireEvent.keyDown(handle, { key: 'ArrowLeft' });
    expect(onInput).toHaveBeenLastCalledWith(264);
  });

  it('jumps to the bounds with Home and End', () => {
    const { handle, onInput } = setup();
    fireEvent.keyDown(handle, { key: 'Home' });
    expect(onInput).toHaveBeenLastCalledWith(200);
    fireEvent.keyDown(handle, { key: 'End' });
    expect(onInput).toHaveBeenLastCalledWith(600);
  });

  it('jumps to bounds that are off the step grid exactly with Home and End', () => {
    const { handle, onInput } = setup({ min: 206, max: 304, step: 10 });
    fireEvent.keyDown(handle, { key: 'Home' });
    expect(onInput).toHaveBeenLastCalledWith(206);
    fireEvent.keyDown(handle, { key: 'End' });
    expect(onInput).toHaveBeenLastCalledWith(304);
  });

  it('gives Home the smallest pane and End the largest when inverted too', () => {
    const { handle, onInput } = setup({ invert: true });
    fireEvent.keyDown(handle, { key: 'Home' });
    expect(onInput).toHaveBeenLastCalledWith(200);
    fireEvent.keyDown(handle, { key: 'End' });
    expect(onInput).toHaveBeenLastCalledWith(600);
  });

  it('ends the drag when the release lands off the handle', () => {
    // The whole point of the session: pointerup on the document, not the
    // element, is what a real drag that leaves the handle delivers.
    const { handle, onInput, onChange } = setup();
    fireEvent.pointerDown(handle, { button: 0, pointerId: 3, clientX: 500 });
    fireEvent.pointerMove(document, { pointerId: 3, clientX: 540 });
    expect(onInput).toHaveBeenLastCalledWith(300);
    fireEvent.pointerUp(document, { pointerId: 3, clientX: 540 });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(300);
  });

  // Chrome releases capture a beat before it delivers pointerup, so ending the
  // gesture here throws away a release that has already been dispatched. The
  // other half of the rule — a detached origin does cancel — is owned by
  // pointerSession.test.ts.
  it('keeps dragging when capture is lost and the handle is still in the document', () => {
    const { handle, onInput, onChange } = setup();
    fireEvent.pointerDown(handle, { button: 0, pointerId: 3, clientX: 500 });
    fireEvent.pointerMove(document, { pointerId: 3, clientX: 540 });
    handle.dispatchEvent(new PointerEvent('lostpointercapture', { pointerId: 3, bubbles: true }));
    fireEvent.pointerMove(document, { pointerId: 3, clientX: 560 });
    expect(onInput).toHaveBeenLastCalledWith(320);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('reads a move with no button held as the release that never arrived', () => {
    const { handle, onInput, onChange } = setup();
    fireEvent.pointerDown(handle, { button: 0, buttons: 1, pointerId: 3, clientX: 500 });
    onInput.mockClear();
    fireEvent.pointerMove(document, { buttons: 0, pointerId: 3, clientX: 540 });
    expect(onChange).toHaveBeenCalledWith(300);
    expect(onInput).toHaveBeenCalledTimes(1);
    expect(onInput).toHaveBeenCalledWith(300);
  });

  it('moves the pane to a release that lands where no move reported before committing it', () => {
    const { handle, onInput, onChange } = setup();
    fireEvent.pointerDown(handle, { button: 0, clientX: 500 });
    fireEvent.pointerMove(handle, { clientX: 520 });
    fireEvent.pointerUp(handle, { clientX: 540 });
    expect(onInput).toHaveBeenLastCalledWith(300);
    expect(onChange).toHaveBeenCalledWith(300);
  });

  it('leaves an off-grid pane where it is when a press is released without moving', () => {
    const { handle, onInput, onChange, onCancel } = setup({ value: 253, step: 10 });
    fireEvent.pointerDown(handle, { button: 0, clientX: 500 });
    fireEvent.pointerUp(handle, { clientX: 500 });
    expect(onInput).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('cancels where the pointer returns to the press point, putting an off-grid pane back exactly', () => {
    const { handle, onInput, onChange, onCancel } = setup({ value: 253, step: 10 });
    fireEvent.pointerDown(handle, { button: 0, clientX: 500 });
    fireEvent.pointerMove(handle, { clientX: 540 });
    expect(onInput).toHaveBeenLastCalledWith(290);
    fireEvent.pointerUp(handle, { clientX: 500 });
    expect(onInput).toHaveBeenLastCalledWith(253);
    expect(onChange).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('puts the pane back within bounds that changed during the drag', () => {
    const onInput = vi.fn();
    const onCancel = vi.fn();
    const props = { value: 260, max: 600, onInput, onCancel, 'aria-label': 'Resize sidebar' };
    const { container, rerender } = render(<ResizeHandle min={200} {...props} />);
    const handle = container.querySelector<HTMLElement>('[role="separator"]')!;
    fireEvent.pointerDown(handle, { button: 0, pointerId: 3, clientX: 500 });
    fireEvent.pointerMove(document, { pointerId: 3, clientX: 590 });
    rerender(<ResizeHandle min={300} {...props} />);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onInput).toHaveBeenLastCalledWith(300);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('drags along the cross axis when horizontal', () => {
    const { handle, onInput } = setup({ orientation: 'horizontal', value: 80, min: 40, max: 200 });
    expect(handle.getAttribute('aria-orientation')).toBe('horizontal');
    fireEvent.pointerDown(handle, { button: 0, clientY: 100 });
    fireEvent.pointerMove(handle, { clientY: 130 });
    expect(onInput).toHaveBeenLastCalledWith(110);
  });

  it('keeps the pane\'s size when the orientation changes mid-drag, and follows the new axis from there', () => {
    const onInput = vi.fn();
    const onCancel = vi.fn();
    const props = { value: 260, min: 40, max: 600, onInput, onCancel, 'aria-label': 'Resize' };
    const { rerender } = render(<ResizeHandle orientation="vertical" {...props} />);
    const handle = splitter();
    fireEvent.pointerDown(handle, { button: 0, clientX: 500, clientY: 100 });
    fireEvent.pointerMove(handle, { clientX: 540, clientY: 100 });
    expect(onInput).toHaveBeenLastCalledWith(300);
    rerender(<ResizeHandle orientation="horizontal" {...props} />);
    fireEvent.pointerMove(handle, { clientX: 540, clientY: 101 });
    expect(onInput).toHaveBeenLastCalledWith(301);
    fireEvent.pointerMove(handle, { clientX: 400, clientY: 120 });
    expect(onInput).toHaveBeenLastCalledWith(320);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onInput).toHaveBeenLastCalledWith(260);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});

describe('ResizeHandle in a right-to-left row', () => {
  /** The handle in a row whose `dir` the test sets, with the callbacks it reports to. */
  function inRow(dir: 'ltr' | 'rtl', props: Partial<React.ComponentProps<typeof ResizeHandle>> = {}) {
    const onInput = vi.fn();
    const { container } = render(
      <div dir={dir}>
        <ResizeHandle value={260} min={200} max={600} onInput={onInput} aria-label="Resize" {...props} />
      </div>,
    );
    const row = container.firstElementChild as HTMLElement;
    const handle = row.querySelector<HTMLElement>('[role="separator"]')!;
    return { row, handle, onInput };
  }
  const dragBy = (handle: HTMLElement, dx: number) => {
    fireEvent.pointerDown(handle, { button: 0, clientX: 500 });
    fireEvent.pointerMove(handle, { clientX: 500 + dx });
    fireEvent.pointerUp(handle, { clientX: 500 + dx });
  };

  it.each([
    ['a leading pane, right of the handle', false, -40, 'ArrowLeft'],
    ['a trailing pane, left of the handle', true, 40, 'ArrowRight'],
  ] as const)('grows %s toward the pointer and the arrow that point at it', (_, invert, dx, key) => {
    const { handle, onInput } = inRow('rtl', { invert });
    dragBy(handle, dx);
    expect(onInput).toHaveBeenLastCalledWith(300);
    onInput.mockClear();
    fireEvent.keyDown(handle, { key });
    expect(onInput).toHaveBeenLastCalledWith(261);
  });

  it('turns a horizontal handle the same way in either direction', () => {
    const { handle, onInput } = inRow('rtl', { orientation: 'horizontal', invert: true });
    fireEvent.pointerDown(handle, { button: 0, clientY: 500 });
    fireEvent.pointerMove(handle, { clientY: 460 });
    fireEvent.pointerUp(handle, { clientY: 460 });
    expect(onInput).toHaveBeenLastCalledWith(300);
    fireEvent.keyDown(handle, { key: 'ArrowUp' });
    expect(onInput).toHaveBeenLastCalledWith(261);
  });

  it('follows a change of direction after mount', async () => {
    const { row, handle, onInput } = inRow('ltr', { invert: true });
    fireEvent.keyDown(handle, { key: 'ArrowLeft' });
    expect(onInput).toHaveBeenLastCalledWith(261);
    // The direction is read again when a `dir` anywhere in the document changes, which a MutationObserver reports.
    await act(async () => {
      row.dir = 'rtl';
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    fireEvent.keyDown(handle, { key: 'ArrowRight' });
    expect(onInput).toHaveBeenLastCalledWith(261);
    dragBy(handle, 40);
    expect(onInput).toHaveBeenLastCalledWith(300);
  });
});
