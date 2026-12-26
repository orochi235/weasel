import '@weasel-js/theme/tokens.css';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeAll, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { Motion } from './Motion';
import { expectPanesFit } from '../37-views/testing/narrowFrame';

beforeAll(async () => {
  await page.viewport(1200, 900);
});
afterEach(cleanup);

/** The example, with its toolbar, its panel, and readers for what each shows. Every control is found afresh on
 *  each use, scoped to the toolbar or the panel that holds it. */
function mount() {
  const app = render(<Motion />);
  const bar = app.getByRole('toolbar', { name: 'Zoom' });
  const side = app.getByRole('complementary', { name: 'Motion' });
  const title = () => within(side).getByRole('button', { name: 'Motion' });
  const readout = app.getByRole('group', { name: 'Readout' });
  return {
    /** The panel's height: its title's and as much of its body as shows. */
    panelHeight: () => side.firstElementChild!.getBoundingClientRect().height,
    /** Whether a fold is under way, and whether the panel holds its body. */
    folding: () => side.firstElementChild!.hasAttribute('data-folding'),
    holdsBody: () => within(side).queryByText('Slow motion') !== null,
    /** A figure of the readout, in percent as it is drawn. */
    figure: (label: 'Committed' | 'Shown') => parseFloat(within(readout).getByText(label).nextElementSibling!.textContent!.replace('−', '-')),
    /** Moves the slider's thumb to one end, as the Home and End keys do. */
    slideTo: (key: 'Home' | 'End') => fireEvent.keyDown(within(bar).getByRole('slider', { name: 'Zoom' }), { key }),
    toggle: () => fireEvent.click(title()),
    spring: (name: string) => fireEvent.click(within(side).getByText(name)),
    stop: () => fireEvent.click(within(bar).getByRole('button', { name: 'Stop' })),
    slowMotion: () => fireEvent.click(within(side).getByRole('button', { name: 'Slow motion' })),
  };
}

/** Opens the panel and turns on slow motion, so a test can act while a spring is part way. */
async function slowed(app: ReturnType<typeof mount>) {
  app.toggle();
  await expect.poll(app.folding).toBe(false);
  app.slowMotion();
}

it('eases the panel open from its title, and folded again from a second press', async () => {
  const app = mount();
  const folded = app.panelHeight();
  expect(app.holdsBody()).toBe(false);
  await slowed(app);
  const open = app.panelHeight();
  expect(open).toBeGreaterThan(folded + 40);
  // A slow machine may draw no frame within one fold, so the title is pressed again until a fold is seen part way.
  const seesPartWay = () => expect.poll(() => {
    if (!app.folding()) app.toggle();
    const h = app.panelHeight();
    return h > folded + 2 && h < open - 2;
  }, { interval: 10, timeout: 15000 }).toBe(true);
  const settlesAt = async (body: boolean, height: number) => {
    await expect.poll(app.folding, { timeout: 5000 }).toBe(false);
    if (app.holdsBody() !== body) app.toggle();
    await expect.poll(app.folding, { timeout: 5000 }).toBe(false);
    expect(app.holdsBody()).toBe(body);
    expect(app.panelHeight()).toBeCloseTo(height, 0);
  };
  await seesPartWay();
  await settlesAt(false, folded);
  await seesPartWay();
  await settlesAt(true, open);
});

it('commits the value the slider sets at once, and springs the shown value onto it', async () => {
  const app = mount();
  app.slideTo('End');
  await expect.poll(() => app.figure('Committed')).toBe(400);
  // Three readings in a row at 400, so a spring passing through it on an overshoot does not count as settled.
  const shown: number[] = [];
  await expect.poll(() => {
    shown.push(app.figure('Shown'));
    return shown.slice(-3);
  }, { timeout: 5000 }).toEqual([400, 400, 400]);
});

it('carries the shown value on from where it stands when the value changes mid-flight', async () => {
  const app = mount();
  await slowed(app);
  app.slideTo('End');
  let before = 0;
  await expect.poll(() => {
    before = app.figure('Shown');
    return before;
  }).toBeGreaterThanOrEqual(200);
  app.slideTo('Home');
  const after: number[] = [];
  await expect.poll(() => {
    after.push(app.figure('Shown'));
    return after[after.length - 1];
  }, { timeout: 15000 }).toBe(25);
  // The first value drawn after the change is higher still: the new spring took over the old one's upward speed,
  // rather than starting again from 100 or jumping toward 25.
  const first = after.find((v) => v !== before);
  expect(first).toBeGreaterThan(before);
});

it('stops the shown value where it stands, and commits it there', async () => {
  const app = mount();
  await slowed(app);
  app.slideTo('End');
  let before = 0;
  await expect.poll(() => {
    before = app.figure('Shown');
    return before;
  }).toBeGreaterThanOrEqual(200);
  app.stop();
  // Folding the panel runs on the same animator, so once it is folded, frames have gone by since the stop.
  app.toggle();
  await expect.poll(app.holdsBody, { timeout: 5000 }).toBe(false);
  const stopped = app.figure('Shown');
  expect(stopped).toBeLessThan(before + 20);
  expect(stopped).toBeGreaterThan(before - 20);
  expect(app.figure('Committed')).toBe(stopped);
});

it('commits the slider\'s end when a stop catches the spring past it', async () => {
  const app = mount();
  await slowed(app);
  app.spring('Wobbly');
  for (const [key, end, past] of [['End', 400, 1], ['Home', 25, -1]] as const) {
    app.slideTo(key);
    await expect.poll(() => (app.figure('Shown') - end) * past, { interval: 10, timeout: 10000 }).toBeGreaterThan(5);
    app.stop();
    await expect.poll(() => app.figure('Shown')).toBe(end);
    expect(app.figure('Committed')).toBe(end);
  }
});

it('keeps the readout and the panel inside a narrow frame, wherever the seam goes', async () => {
  await expectPanesFit(<Motion />, 'Resize panel');
});
