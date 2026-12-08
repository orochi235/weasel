import '@weasel-js/theme/tokens.css';
import './Popover.browser.test.css';
import { cleanup } from '@testing-library/react';
import { useRef, useState } from 'react';
import { afterEach, expect, it } from 'vitest';
import { Callout } from '@weasel-js/ui/components/Callout';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

// Where React Aria places an overlay is measured layout, and under a CSS transform: a real browser's.

afterEach(cleanup);

const frames = async (n: number) => {
  for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r));
};

function Scaled({ scale }: { scale: number }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  return (
    <div ref={setBox} className="wzl-popover-test-box" data-scale={scale}>
      <button ref={trigger} type="button" className="wzl-popover-test-trigger">
        Open
      </button>
      {box ? (
        <Callout triggerRef={trigger} portalContainer={box} open placement="bottom" offset={12} showCloseButton={false} title="Menu">
          Item
        </Callout>
      ) : null}
    </div>
  );
}

it.each([1, 1.5, 2])('opens a callout against its trigger inside a box drawn at %s×', async (scale) => {
  const { container } = renderWithIcons(<Scaled scale={scale} />);
  await frames(3);
  const trigger = container.querySelector('button')!.getBoundingClientRect();
  const popover = container.querySelector('[data-weasel-overlay]')!.getBoundingClientRect();
  // The offset is the popover's own px, so it is drawn at the box's scale like everything else in it.
  expect(popover.top).toBeCloseTo(trigger.bottom + 12 * scale, 0);
  expect(popover.left + popover.width / 2).toBeCloseTo(trigger.left + trigger.width / 2, 0);
});

function StaticZoomed() {
  const trigger = useRef<HTMLButtonElement>(null);
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  return (
    <div ref={setBox} className="wzl-popover-test-zoomed">
      <button ref={trigger} type="button">
        Open
      </button>
      {box ? (
        <Callout triggerRef={trigger} portalContainer={box} open placement="bottom" offset={12} showCloseButton={false} title="Menu">
          Item
        </Callout>
      ) : null}
    </div>
  );
}

it('opens a callout against its trigger inside a static box zoomed 2×, with no positioned ancestor', async () => {
  const { container } = renderWithIcons(<StaticZoomed />);
  await frames(3);
  const trigger = container.querySelector('button')!.getBoundingClientRect();
  const popover = container.querySelector('[data-weasel-overlay]')!.getBoundingClientRect();
  // React Aria floors a placement to a whole px of the box, which is 2 client px here.
  expect(Math.abs(popover.top - (trigger.bottom + 12 * 2))).toBeLessThanOrEqual(2);
  expect(Math.abs(popover.left + popover.width / 2 - (trigger.left + trigger.width / 2))).toBeLessThanOrEqual(2);
});

function Bounded() {
  const trigger = useRef<HTMLButtonElement>(null);
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  const [boundary, setBoundary] = useState<HTMLDivElement | null>(null);
  return (
    <div ref={setBox} className="wzl-popover-test-box" data-scale={2}>
      <div ref={setBoundary} className="wzl-popover-test-boundary" />
      <button ref={trigger} type="button" className="wzl-popover-test-trigger" data-at="low">
        Open
      </button>
      {box && boundary ? (
        <Callout
          triggerRef={trigger}
          portalContainer={box}
          boundaryElement={boundary}
          open
          placement="bottom"
          offset={8}
          showCloseButton={false}
          aria-label="Menu"
        >
          <div className="wzl-popover-test-content" data-size="short" />
        </Callout>
      ) : null}
    </div>
  );
}

it('flips a callout against a boundary inside a box drawn at 2×, measured at the box\'s scale', async () => {
  const { container } = renderWithIcons(<Bounded />);
  await frames(3);
  const trigger = container.querySelector('button')!.getBoundingClientRect();
  const popover = container.querySelector('[data-weasel-overlay]')!.getBoundingClientRect();
  expect(popover.bottom).toBeLessThanOrEqual(trigger.top);
});
