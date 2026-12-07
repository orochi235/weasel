import '@weasel-js/theme/tokens.css';
import './Popover.browser.test.css';
import { cleanup } from '@testing-library/react';
import { useRef, useState } from 'react';
import { afterEach, expect, it } from 'vitest';
import { Callout } from '@weasel-js/ui/components/Callout';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

// Where the browser lays out a fixed frame under a transformed shadow host is measured layout: a real browser's.

let host: HTMLElement | null = null;

afterEach(() => {
  cleanup();
  host?.remove();
  host = null;
});

const frames = async (n: number) => {
  for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r));
};

function InShadow() {
  const trigger = useRef<HTMLButtonElement>(null);
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  return (
    <div ref={setBox} className="wzl-popover-test-positioned">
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

it('opens a popover against its trigger inside a shadow root under a translated host', async () => {
  host = document.createElement('div');
  host.style.transform = 'translate(60px, 40px)';
  document.body.append(host);
  const shadow = host.attachShadow({ mode: 'open' });
  // The page's stylesheets do not reach into a shadow root; the overlay frame's own rules need to.
  for (const style of document.querySelectorAll('style')) shadow.append(style.cloneNode(true));
  const mount = document.createElement('div');
  shadow.append(mount);
  renderWithIcons(<InShadow />, { container: mount });
  await frames(3);
  const button = shadow.querySelector('button')!.getBoundingClientRect();
  const popover = shadow.querySelector('[data-weasel-overlay]')!.getBoundingClientRect();
  expect(popover.top).toBeCloseTo(button.bottom + 12, 0);
  expect(popover.left + popover.width / 2).toBeCloseTo(button.left + button.width / 2, 0);
});
