import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { useRef } from 'react';
import { AlignOverTrigger, NO_NUDGE, type Press } from './alignOverTrigger';

afterEach(cleanup);

/** A list opened over its trigger by a mouse press still held at (0, 0). */
function Opened() {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const pressRef = useRef<Press | null>({ x: 0, y: 0, at: performance.now(), pointerId: 1, pointerType: 'mouse' });
  return (
    <>
      <button ref={triggerRef}>Open</button>
      <div data-weasel-overlay="">
        <AlignOverTrigger triggerRef={triggerRef} pressRef={pressRef} applied={NO_NUDGE} onMeasure={() => {}} />
        <div role="option" aria-selected="false">Row</div>
      </div>
    </>
  );
}

const release = (el: Element) => fireEvent.pointerUp(el, { pointerId: 1, pointerType: 'mouse', clientX: 0, clientY: 0 });

describe('the release that ends the opening click', () => {
  it('is kept from the row it lands on', () => {
    const { getByRole } = render(<Opened />);
    expect(release(getByRole('option'))).toBe(false);
  });

  it('is no longer awaited once the opening press is canceled, so the next click reaches the row', () => {
    const { getByRole } = render(<Opened />);
    fireEvent.pointerCancel(document, { pointerId: 1, pointerType: 'mouse' });
    expect(release(getByRole('option'))).toBe(true);
  });
});
