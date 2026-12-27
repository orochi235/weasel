import { fireEvent, render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useDragHandle, useDropZone } from './pointerDrag';

it('hits the drop zone behind a custom ghost badge with pointer events', () => {
  const onOver = vi.fn();
  const onDrop = vi.fn();
  const ghost = document.createElement('div');
  ghost.style.cssText = 'position:fixed;left:0;top:0;width:40px;height:40px;z-index:10001';
  const badge = ghost.appendChild(document.createElement('span'));
  badge.style.cssText = 'display:block;width:100%;height:100%;pointer-events:auto';
  const payload = { kind: 'item', ids: ['a'] };

  function Example() {
    const handle = useDragHandle(() => payload, { createGhost: () => ghost });
    const zone = useDropZone<HTMLDivElement>({ accepts: () => true, onOver, onDrop });
    return (
      <>
        <div {...handle}>Source</div>
        <div ref={zone} style={{ position: 'fixed', left: 80, top: 80, width: 40, height: 40, zIndex: 10000 }} />
      </>
    );
  }

  const view = render(<Example />);
  const pointer = { pointerId: 1, pointerType: 'mouse', button: 0 };
  try {
    fireEvent.pointerDown(view.getByText('Source'), { ...pointer, buttons: 1, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(document, { ...pointer, buttons: 1, clientX: 100, clientY: 100 });
    expect(ghost.contains(document.elementFromPoint(100, 100))).toBe(false);
    expect(onOver).toHaveBeenCalledWith(true);
    fireEvent.pointerUp(badge, { ...pointer, clientX: 100, clientY: 100 });
    expect(onDrop).toHaveBeenCalledExactlyOnceWith(payload, 100, 100);
  } finally {
    fireEvent.pointerCancel(document, pointer);
    view.unmount();
  }
});
