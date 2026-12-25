import '@weasel-js/theme/tokens.css';
import 'windease/styles.css';
import '../../styles.less';
import '../../lab/presentation.browser.test.less';
import { cleanup } from '@testing-library/react';
import { Lab } from '@weasel-js/labkit';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import type { CSSProperties, ReactNode } from 'react';
import { afterEach, expect, test } from 'vitest';
import type { Instrument } from '../../instrument/types';
import type { LabContribution } from '../labTypes';
import type { RegionContribution, TrialChromeContext, TrialContribution } from '../types';
import { SidebarPanes } from './SidebarPanes';

afterEach(cleanup);

const Stub: Instrument = {
  name: 'Stub',
  initialState: () => ({}),
  render: () => <div>stub</div>,
};

const stories: LabContribution = {
  id: 'stories',
  region: 'sidebar',
  item: { title: 'Stories', body: <p>a story</p> },
};

const controls: TrialContribution = {
  id: 'controls',
  region: 'sidebar',
  item: { title: 'Controls', body: <p>a control</p> },
};

const frames = (n: number) =>
  new Promise<void>((done) => {
    const step = (left: number) => (left ? requestAnimationFrame(() => step(left - 1)) : done());
    step(n);
  });

// windease remounts the panels a lab's sidebar stacks while it settles. A ResizeObserver left on a section bar
// it removed reported the bar shrinking to nothing, and Chrome raised that as a loop error on every lab's load.
// The browser project's setup fails any test that raises one.
test('a lab with sidebar sections loads without a ResizeObserver loop error', async () => {
  const { container } = renderWithIcons(
    <div className="lk-present-frame">
      <Lab instruments={[Stub]} chrome={[controls]} labChrome={[stories]} />
    </div>,
  );
  await expect.poll(() => container.querySelectorAll('.lk-sidebar-section__bar').length).toBe(2);
  await frames(10);
});

const ctx = {
  collapsedSections: {},
  setSectionCollapsed: () => {},
} as unknown as TrialChromeContext;
const VIEWPORT = { w: 300, h: 400 };
const paragraphs = Array.from({ length: 40 }, (_, i) => `Paragraph ${i + 1}`).map((text) => (
  <p key={text}>{text}</p>
));

function stack(contributions: RegionContribution<TrialChromeContext>[], frame?: CSSProperties) {
  return renderWithIcons(
    <div style={{ display: 'flex', flexDirection: 'column', width: 300, height: 400, ...frame }}>
      <SidebarPanes contributions={contributions} ctx={ctx} viewport={VIEWPORT} />
    </div>,
  );
}

const filling = (body: ReactNode): RegionContribution<TrialChromeContext>[] => [
  { id: 'a', region: 'sidebar', item: { title: 'Long', fill: true, body } },
  { id: 'b', region: 'sidebar', item: { title: 'Short', body: 'short' } },
];

test('a filling section of ordinary content scrolls its body to the end', async () => {
  const { container } = stack(filling(paragraphs));
  const filled = () =>
    container.querySelector<HTMLElement>(
      '.lk-sidebar-section[data-fill] > .lk-sidebar-section__body',
    );
  await expect.poll(filled).toBeTruthy();
  const body = filled() as HTMLElement;
  await expect.poll(() => body.scrollHeight > body.clientHeight).toBe(true);
  expect(getComputedStyle(body).overflowY).toBe('auto');
});

test('a filling section whose body brings its own scroller fits it, with no second scrollbar', async () => {
  const { container } = stack(
    filling(
      <div data-testid="own" style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto' }}>
        {paragraphs}
      </div>,
    ),
  );
  await expect.poll(() => container.querySelector('[data-testid="own"]')).toBeTruthy();
  const own = container.querySelector('[data-testid="own"]') as HTMLElement;
  const body = own.parentElement as HTMLElement;
  await expect.poll(() => own.scrollHeight > own.clientHeight).toBe(true);
  expect(body.scrollHeight).toBeLessThanOrEqual(body.clientHeight + 1);
});

test('a folded pane under a scaled ancestor is as tall as its bar in layout pixels', async () => {
  const folded = { ...ctx, collapsedSections: { b: true } } as TrialChromeContext;
  const { container } = renderWithIcons(
    <div style={{ transform: 'scale(0.5)', transformOrigin: '0 0' }}>
      <div style={{ display: 'flex', flexDirection: 'column', width: 300, height: 400 }}>
        <SidebarPanes
          contributions={[
            { id: 'a', region: 'sidebar', item: { title: 'Open', body: 'open' } },
            { id: 'b', region: 'sidebar', item: { title: 'Folded', body: 'folded' } },
          ]}
          ctx={folded}
          viewport={VIEWPORT}
        />
      </div>
    </div>,
  );
  const bars = () => [...container.querySelectorAll<HTMLElement>('.lk-sidebar-section__bar')];
  await expect.poll(() => bars().length).toBe(2);
  const bar = bars()[1] as HTMLElement;
  const pane = () =>
    Number.parseFloat(
      ((bar.closest('.windease-panel') as HTMLElement).parentElement as HTMLElement).style.height,
    );
  await expect.poll(pane).toBe(bar.offsetHeight);
  expect(bar.getBoundingClientRect().height).toBeCloseTo(bar.offsetHeight / 2, 0);
});

test('beside a declared filler, a section no seam has sized starts at its content height', async () => {
  const { container } = stack([
    { id: 'a', region: 'sidebar', item: { title: 'Fills', fill: true, body: 'fills' } },
    { id: 'b', region: 'sidebar', item: { title: 'Tall', body: paragraphs.slice(0, 4) } },
    { id: 'c', region: 'sidebar', item: { title: 'Short', body: 'short' } },
  ]);
  const sections = () => [...container.querySelectorAll<HTMLElement>('.lk-sidebar-section')];
  await expect.poll(() => sections().length).toBe(3);
  const paneOf = (el: HTMLElement) =>
    Number.parseFloat(
      ((el.closest('.windease-panel') as HTMLElement).parentElement as HTMLElement).style.height,
    );
  const [, tall, short] = sections() as [HTMLElement, HTMLElement, HTMLElement];
  const body = tall.querySelector('.lk-sidebar-section__body') as HTMLElement;
  const bar = tall.querySelector('.lk-sidebar-section__bar') as HTMLElement;
  // The tall one's whole content shows without scrolling (once windease's settle has eased it there), and the short
  // one floors at 96.
  await expect
    .poll(() => Math.abs(paneOf(tall) - (bar.offsetHeight + body.scrollHeight)) <= 1)
    .toBe(true);
  await expect.poll(() => body.scrollHeight - body.clientHeight).toBeLessThanOrEqual(1);
  expect(paneOf(short)).toBe(96);
});
