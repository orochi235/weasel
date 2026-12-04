import { afterEach, describe, expect, it } from 'vitest';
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
});
