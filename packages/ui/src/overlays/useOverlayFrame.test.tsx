import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { useState, type ReactNode } from 'react';
import { Callout } from '../components/Callout';
import { Focusable, Tooltip, TooltipTrigger } from '../components/Tooltip';
import { renderWithIcons } from '../testing/withIcons';

afterEach(cleanup);

/** A positioned themed host, so its overlays are placed in an overlay frame. */
function Host({ children }: { children?: ReactNode }) {
  return (
    <div data-testid="host" data-wzl-theme="interstellar" style={{ position: 'relative' }}>
      {children}
    </div>
  );
}

function WithCallout({ open }: { open: boolean }) {
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  return (
    <div ref={setBox} data-testid="host" style={{ position: 'relative' }}>
      {box ? (
        <Callout open={open} portalContainer={box} anchorRect={{ x: 0, y: 0, width: 10, height: 10 }} aria-label="c">
          body
        </Callout>
      ) : null}
    </div>
  );
}

const frameIn = (host: Element) => host.querySelector(':scope > [data-weasel-overlay-frame]');

describe('overlay frames', () => {
  it('leave the host once the popover placed in one closes, and come back when it opens', () => {
    const view = renderWithIcons(<WithCallout open />);
    const host = view.getByTestId('host');
    expect(frameIn(host)).not.toBeNull();
    view.rerender(<WithCallout open={false} />);
    expect(frameIn(host)).toBeNull();
    view.rerender(<WithCallout open />);
    expect(frameIn(host)).not.toBeNull();
  });

  it('leave the host once the tooltip placed in one unmounts, while the host stays', () => {
    const tip = (
      <TooltipTrigger open>
        <Focusable><button type="button">Save</button></Focusable>
        <Tooltip>Save the document</Tooltip>
      </TooltipTrigger>
    );
    const view = render(<Host>{tip}</Host>);
    const host = view.getByTestId('host');
    expect(frameIn(host)).not.toBeNull();
    view.rerender(<Host />);
    expect(frameIn(host)).toBeNull();
  });
});
