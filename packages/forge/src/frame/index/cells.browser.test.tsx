import '@weasel-js/theme/tokens.css';
import './index.css';
import '../../shell/shell.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { meta, story } from '@weasel-js/forge';
import { f } from '@weasel-js/labkit/config';
import { IndexPage, loadNativeModule, type IndexEnv } from '@weasel-js/forge/testing/frame';

// Which cells mount, and the boxes they hold, are layout, which jsdom does not compute.

afterEach(cleanup);

const TRIAL = { width: 1000, height: 600 };

/** The index page of the stories `specs` exports, in a trial host as the workshop gives it. */
async function indexOf(specs: Record<string, unknown>, width = TRIAL.width) {
  await page.viewport(1200, 900);
  const stories = loadNativeModule({ default: meta({ title: 'ui/Cells' }), ...specs }, 'ui/Cells');
  const env: IndexEnv = { title: 'ui/Cells', stories, descriptions: {}, globals: {}, decorators: [], open: () => {}, onError: () => {} };
  const { container } = render(
    <div className="fg-story" style={{ width, height: TRIAL.height }}>
      <div className="fg-story__scroll">
        <IndexPage env={env} render={null} />
      </div>
    </div>,
  );
  const get = (selector: string) => container.querySelector<HTMLElement>(selector) as HTMLElement;
  return { container, get, scroller: get('.fg-story__scroll') };
}

const settled = () => new Promise((done) => setTimeout(done, 400));

test.each(['padded', 'centered'] as const)('a page of many %s variants mounts only those near the viewport', async (layout) => {
  const mounted = new Set<string>();
  const choices = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
  const config = f.schema(Object.fromEntries(['one', 'two', 'three', 'four', 'five', 'six'].map((key) => [key, f.enum('a', [...choices])])));
  await indexOf({
    Many: story({
      layout,
      config,
      render: ({ config: held }) => {
        mounted.add(JSON.stringify(held));
        return <div data-body="" style={{ width: 700, height: 500 }} />;
      },
    }),
  });
  await expect.poll(() => mounted.size).toBeGreaterThan(0);
  await settled();
  // Six rows of eight, whose `a` cells are all the defaults: 43 configs. Three trials' height holds a few of them.
  expect(mounted.size).toBeLessThan(12);
});

test('a fullscreen story’s fixed-position content stays in its cell, as in its trial', async () => {
  const { get } = await indexOf({
    Modal: story({ layout: 'fullscreen', render: () => <div data-body="" style={{ position: 'fixed', inset: 0 }} /> }),
  });
  await expect.poll(() => get('[data-body]')).not.toBeNull();
  const body = get('[data-body]').getBoundingClientRect();
  const stage = get('.fg-index-cell__stage').getBoundingClientRect();
  expect([body.left, body.top, body.width, body.height]).toEqual([stage.left, stage.top, stage.width, stage.height]);
});

const box = (width: number, height = 100) => <div data-body="" style={{ width, height }} />;

// Each is wide enough to wrap while mounted, and would fit beside its neighbor at an empty cell's width.
test.each([
  ['a centered example under its text', () => story({ layout: 'centered', render: () => box(640) })],
  ['padded variants on lines of their own', () => story({ layout: 'padded', config: f.schema({ on: f.boolean(false) }), render: () => box(520) })],
])('scrolling away from %s moves nothing below it', async (_, wide) => {
  const { container, get, scroller } = await indexOf({
    Wide: wide(),
    After: story({ render: () => <div data-after="" style={{ height: 4000 }} /> }),
  });
  await expect.poll(() => get('[data-body]')).not.toBeNull();
  await expect.poll(() => get('[data-after]')).not.toBeNull();
  await settled();
  const below = () => container.querySelectorAll('.fg-index-story')[1]!.getBoundingClientRect().top + scroller.scrollTop;
  const before = below();
  scroller.scrollTop = 3000;
  await expect.poll(() => get('[data-body]')).toBeNull();
  expect(Math.abs(below() - before)).toBeLessThanOrEqual(1);
});

test.each(['fullscreen', 'padded', 'centered'] as const)('a %s story with a viewport gets a box of that size, whatever the column', async (layout) => {
  const { get } = await indexOf(
    { Sized: story({ layout, viewport: { width: 960, height: 640 }, render: () => <div data-body="" style={{ position: 'absolute', inset: 0, minHeight: '100cqb' }} /> }) },
    700,
  );
  await expect.poll(() => get('[data-body]')).not.toBeNull();
  await settled();
  const { width, height } = get('[data-body]').getBoundingClientRect();
  expect([width, height]).toEqual([960, 640]);
  const stage = get('.fg-index-cell__stage');
  expect(stage.scrollWidth).toBe(960);
  expect(stage.getBoundingClientRect().right).toBeLessThanOrEqual(700);
});
