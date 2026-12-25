import '@weasel-js/theme/tokens.css';
import 'windease/styles.css';
import '../styles.less';
import './presentation.browser.test.less';
import { act, cleanup } from '@testing-library/react';
import {
  Lab,
  LabContext,
  type LabContextValue,
  type Presentation,
  usePresentation,
} from '@weasel-js/labkit';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { useContext } from 'react';
import { afterEach, expect, test } from 'vitest';
import type { Instrument } from '../instrument/types';
import { requireValue } from '../testing/require';

// What presenting hides and what it fills is layout, and what it hands the page
// is a computed color-scheme: a browser's to answer.

afterEach(cleanup);

const Painted: Instrument = {
  name: 'Painted',
  initialState: () => ({}),
  canvas: {
    layers: [
      {
        id: 'fill',
        draw: (ctx) => {
          ctx.fillStyle = 'rgb(0, 128, 255)';
          ctx.fillRect(-1e5, -1e5, 2e5, 2e5);
        },
      },
    ],
  },
  render: () => null,
};

let presentation: Presentation | null = null;
let lab: LabContextValue | null = null;
function Capture() {
  presentation = usePresentation();
  return (
    <LabContext.Consumer>
      {(value) => {
        lab = value;
        return null;
      }}
    </LabContext.Consumer>
  );
}

function mount(present: boolean) {
  return renderWithIcons(
    <div className="lk-present-frame">
      <Lab instruments={[Painted]} present={present}>
        <Capture />
      </Lab>
    </div>,
  );
}

const box = (el: Element | null) => el?.getBoundingClientRect();
const hasBox = (el: Element | null) => !!el && el.getClientRects().length > 0;

test('a presented trial fills the lab and nothing else has a box', async () => {
  const { container } = mount(true);
  await expect
    .poll(() => box(container.querySelector('.lk-trial__stage'))?.width)
    .toBeGreaterThan(0);
  const labEl = container.querySelector('.lk-lab');
  const trial = container.querySelector('.lk-trial[data-lk-presented]');
  const stage = container.querySelector('.lk-trial__stage');

  expect(box(trial)).toEqual(box(container.querySelector('.lk-lab__body')));
  expect(box(stage)).toEqual(box(trial));
  expect(box(labEl)?.height).toBe(480);
  expect(box(stage)?.height).toBe(480);
  expect(
    getComputedStyle(container.querySelector('.lk-canvas-stack') as Element).backgroundColor,
  ).toBe('rgba(0, 0, 0, 0)');
  for (const hidden of ['.lk-viewport-controls', '.lk-shell-header', '.lk-trial__titlebar']) {
    expect(container.querySelector(hidden), hidden).not.toBeNull();
  }
  for (const hidden of [
    '.lk-viewport-controls',
    '.lk-shell-header',
    '.lk-trial__titlebar',
    '.lk-trial__toolbar',
    '.lk-trial__status',
    '.lk-trial__sidebar',
  ]) {
    expect(hasBox(container.querySelector(hidden)), hidden).toBe(false);
  }
});

/** An instrument that draws DOM, the kind the trial's theme wraps in a box of its own. */
const Page: Instrument = {
  name: 'Page',
  initialState: () => ({}),
  render: () => <p className="lk-test-page">page</p>,
};

test("nothing between a presented trial's content and the page paints a background", async () => {
  const { container } = renderWithIcons(
    <div className="lk-present-frame">
      <Lab instruments={[Page]} present />
    </div>,
  );
  await expect.poll(() => box(container.querySelector('.lk-test-page'))?.width).toBeGreaterThan(0);
  expect(container.querySelector('.lk-trial__stage .lk-trial__themed')).not.toBeNull();
  const painted: string[] = [];
  for (
    let el = container.querySelector('.lk-test-page');
    el && el !== container;
    el = el.parentElement
  ) {
    const bg = getComputedStyle(el).backgroundColor;
    if (bg !== 'rgba(0, 0, 0, 0)') painted.push(`${el.className} ${bg}`);
  }
  expect(painted).toEqual([]);
});

test("a presented trial hides the lab's overlay contributions", async () => {
  const { container } = renderWithIcons(
    <div className="lk-present-frame">
      <Lab
        instruments={[Painted]}
        present
        labChrome={[
          { id: 'note', region: 'overlay', render: () => <p className="lk-test-overlay">note</p> },
        ]}
      />
    </div>,
  );
  await expect
    .poll(() => box(container.querySelector('.lk-trial__stage'))?.width)
    .toBeGreaterThan(0);
  expect(container.querySelector('.lk-test-overlay')).not.toBeNull();
  expect(hasBox(container.querySelector('.lk-test-overlay'))).toBe(false);
  expect(hasBox(container.querySelector('.lk-lab__layer--over'))).toBe(true);
});

test('a presenting lab hands the page back its own color-scheme and a clear ground', () => {
  mount(true);
  const root = getComputedStyle(document.documentElement);
  expect(root.colorScheme).toBe('normal');
  expect(root.backgroundColor).toBe('rgba(0, 0, 0, 0)');
  expect(getComputedStyle(document.body).backgroundColor).toBe('rgba(0, 0, 0, 0)');
  cleanup();
  expect(getComputedStyle(document.documentElement).colorScheme).not.toBe('normal');
});

test('a presenting lab in dark mode draws no starfield over the page', () => {
  const stars = (present: boolean) => {
    renderWithIcons(<Lab instruments={[Painted]} present={present} mode="dark" />);
    const display = getComputedStyle(
      document.querySelector('.lk-lab') as Element,
      '::before',
    ).display;
    cleanup();
    return display;
  };
  expect(stars(false)).not.toBe('none');
  expect(stars(true)).toBe('none');
});

test('entering and leaving keeps every trial’s canvas element', async () => {
  const { container } = mount(false);
  await act(async () => lab?.addTrial('Painted'));
  const canvases = () => [...container.querySelectorAll('.lk-canvas-stack__canvas')];
  await expect.poll(() => canvases().length).toBe(2);
  const before = canvases();

  await act(async () => presentation?.enter());
  const presented = container.querySelector('.lk-trial[data-lk-presented]');
  expect(box(presented)).toEqual(box(container.querySelector('.lk-lab__body')));
  expect(container.querySelectorAll('.lk-trial').length).toBe(2);
  expect(canvases().filter(hasBox)).toHaveLength(1);

  await act(async () => presentation?.exit());
  expect(canvases()).toEqual(before);
  expect(canvases().filter(hasBox)).toHaveLength(2);
});

const Timed: Instrument = { ...Painted, name: 'Timed', clock: { duration: 1000 } };

function mountTimed(frame: string, transport?: { minWidth: number }) {
  return renderWithIcons(
    <div className={frame}>
      <Lab instruments={[Timed]} present {...(transport ? { transport } : {})}>
        <Capture />
      </Lab>
    </div>,
  );
}

test('play controls sit along the bottom of a presented trial, inside it', async () => {
  const { container, findByRole } = mountTimed('lk-present-frame');
  const play = await findByRole('button', { name: 'Play' });
  const controls = play.closest('.lk-presented-transport');
  const trial = container.querySelector('[data-lk-presented]');
  await expect.poll(() => box(controls)?.width ?? 0).toBeGreaterThan(0);
  const c = box(controls) as DOMRect;
  const t = box(trial) as DOMRect;
  expect(c.bottom).toBeLessThanOrEqual(t.bottom);
  expect(c.bottom).toBeGreaterThan(t.bottom - 40);
  expect(c.left).toBeGreaterThanOrEqual(t.left);
  expect(c.right).toBeLessThanOrEqual(t.right);
  // Laid over the canvas, not taking room from it.
  expect(box(container.querySelector('.lk-canvas-stack'))?.height).toBe(t.height);
});

test('play controls are hidden in a presented box too narrow for them', async () => {
  const { container, findByRole } = mountTimed('lk-present-frame lk-present-frame--narrow');
  const play = await findByRole('button', { name: 'Play', hidden: true });
  await expect.poll(() => box(container.querySelector('[data-lk-presented]'))?.width).toBe(360);
  expect(hasBox(play)).toBe(false);
});

test('a lab says how narrow is too narrow for its play controls', async () => {
  const { container, findByRole } = mountTimed('lk-present-frame lk-present-frame--narrow', {
    minWidth: 300,
  });
  const play = await findByRole('button', { name: 'Play' });
  await expect.poll(() => box(container.querySelector('[data-lk-presented]'))?.width).toBe(360);
  await expect.poll(() => hasBox(play)).toBe(true);
});

const Centered: Instrument = {
  ...Painted,
  name: 'Centered',
  canvas: {
    layers: Painted.canvas?.layers ?? [],
    initialView: (size) => ({ zoom: 1, pan: { x: size.width / 2, y: size.height / 2 } }),
  },
};

test('a new trial places its view once, in the room its status strip leaves', async () => {
  const views: unknown[] = [];
  function Views() {
    const { trials, focusedTrialId } = requireValue(useContext(LabContext));
    const view = trials.find((t) => t.id === focusedTrialId)?.view;
    if (view != null && view !== views.at(-1)) views.push(view);
    return null;
  }
  const { container } = renderWithIcons(
    <div className="lk-present-frame">
      <Lab instruments={[Centered]}>
        <Capture />
        <Views />
      </Lab>
    </div>,
  );
  await act(async () => lab?.addTrial('Centered'));
  for (let i = 0; i < 10; i++) await act(() => new Promise((r) => requestAnimationFrame(r)));
  const stack = box(container.querySelector('.lk-canvas-stack'));
  expect(stack?.height).toBe(box(container.querySelector('.lk-trial__body'))?.height);
  expect(views).toEqual([
    { zoom: 1, pan: { x: (stack?.width ?? 0) / 2, y: (stack?.height ?? 0) / 2 } },
  ]);
});

test('entering refits the view to the presented box, and leaving gives the tile its own back', async () => {
  const { container } = renderWithIcons(
    <div className="lk-present-frame">
      <Lab instruments={[Centered]}>
        <Capture />
      </Lab>
    </div>,
  );
  await act(async () => lab?.addTrial('Centered'));
  const focused = () => lab?.trials.find((t) => t.id === lab?.focusedTrialId);
  const stack = () => box(container.querySelector('.lk-canvas-stack'));
  await expect.poll(() => focused()?.view).not.toBeNull();
  expect(stack()?.height).toBe(box(container.querySelector('.lk-trial__body'))?.height);
  expect((focused()?.view as { pan: { y: number } } | undefined)?.pan.y).toBe(
    (stack()?.height ?? 0) / 2,
  );
  const tileView = focused()?.view;

  await act(async () => presentation?.enter());
  const presentedBox = box(container.querySelector('[data-lk-presented] .lk-canvas-stack'));
  expect(presentedBox?.width).toBeGreaterThan(0);
  expect(focused()?.view).toEqual({
    zoom: 1,
    pan: { x: (presentedBox?.width ?? 0) / 2, y: (presentedBox?.height ?? 0) / 2 },
  });

  await act(async () => presentation?.exit());
  expect(focused()?.view).toEqual(tileView);
});

test('a lab that starts presenting gets its sidebar and aside once it leaves, and keeps its canvases after', async () => {
  const errors: string[] = [];
  const onError = (e: ErrorEvent) => errors.push(e.message);
  window.addEventListener('error', onError);
  try {
    const { container } = renderWithIcons(
      <div className="lk-present-frame">
        <Lab
          instruments={[Painted]}
          present
          labChrome={[
            { id: 'tools', region: 'sidebar', item: { title: 'Tools', body: <p>side</p> } },
            { id: 'notes', region: 'aside', item: { title: 'Notes', body: <p>jot</p> } },
          ]}
        >
          <Capture />
        </Lab>
      </div>,
    );
    const canvases = () => [...container.querySelectorAll('.lk-canvas-stack__canvas')];
    await expect.poll(() => canvases().length).toBe(1);
    expect(container.querySelector('.lk-lab__sidebar')).toBeNull();

    await act(async () => presentation?.exit());
    await expect.poll(() => hasBox(container.querySelector('.lk-lab__sidebar'))).toBe(true);
    await expect.poll(() => hasBox(container.querySelector('.lk-lab__aside'))).toBe(true);
    expect(container.textContent).toContain('side');
    expect(container.textContent).toContain('jot');
    await expect.poll(() => canvases().length).toBe(1);
    const before = canvases();

    await act(async () => presentation?.enter());
    await act(async () => presentation?.exit());
    expect(canvases()).toEqual(before);
    expect(hasBox(container.querySelector('.lk-lab__sidebar'))).toBe(true);
    for (let i = 0; i < 3; i++) await act(() => new Promise((r) => requestAnimationFrame(r)));
    expect(errors.filter((m) => /ResizeObserver/.test(m))).toEqual([]);
  } finally {
    window.removeEventListener('error', onError);
  }
});
