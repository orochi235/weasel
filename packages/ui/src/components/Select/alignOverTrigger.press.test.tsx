import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import type { RefObject } from 'react';
import { useTriggerPress, type Press } from './alignOverTrigger';

afterEach(cleanup);

let held: RefObject<Press | null> | null = null;

function Trigger() {
  const [pressRef, onPress] = useTriggerPress();
  held = pressRef;
  return <button onPointerDown={onPress}>Open</button>;
}

describe('useTriggerPress', () => {
  it("holds the press through another pointer's lift, and lets it go on its own", () => {
    const { getByRole } = render(<Trigger />);
    fireEvent.pointerDown(getByRole('button'), { pointerId: 1, pointerType: 'mouse' });
    fireEvent.pointerUp(window, { pointerId: 2, pointerType: 'pen' });
    expect(held!.current?.pointerId).toBe(1);
    fireEvent.pointerUp(window, { pointerId: 1, pointerType: 'mouse' });
    expect(held!.current).toBeNull();
  });

  it('takes its listeners off the window when the trigger unmounts mid-press', () => {
    const added = vi.spyOn(window, 'addEventListener');
    const removed = vi.spyOn(window, 'removeEventListener');
    const { getByRole, unmount } = render(<Trigger />);
    fireEvent.pointerDown(getByRole('button'), { pointerId: 1, pointerType: 'mouse' });
    const listening = added.mock.calls.filter(([type]) => type === 'pointerup' || type === 'pointercancel');
    expect(listening).toHaveLength(2);
    unmount();
    for (const [type, fn] of listening) expect(removed).toHaveBeenCalledWith(type, fn);
    vi.restoreAllMocks();
  });
});
