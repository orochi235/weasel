import '@weasel-js/theme/tokens.css';
import 'windease/styles.css';
import '../styles.less';
import './Split.browser.test.less';
import { cleanup, render } from '@testing-library/react';
import { Split } from '@weasel-js/labkit/primitives';
import { afterEach, expect, test } from 'vitest';

// The width a zone is given beside a sibling or inside its own padding is a layout question, and only a browser lays out.

afterEach(cleanup);

/** The panes' widths once the strip has laid both out. */
async function panes(): Promise<{ sidebar: number; content: number }> {
  for (let frames = 1; frames <= 60; frames++) {
    await new Promise((r) => requestAnimationFrame(r));
    const width = (id: string) =>
      document.querySelector(`[data-node="${id}"]`)?.getBoundingClientRect().width;
    const sidebar = width('lk-split-sidebar');
    const content = width('lk-split-content');
    if (sidebar !== undefined && content !== undefined && content > 0) return { sidebar, content };
  }
  throw new Error('the panes never laid out');
}

test('a Split beside a sibling shrinks its sidebar to fit the width the zone is given', async () => {
  render(
    <div className="lk-root lk-split-test-row">
      <nav className="lk-split-test-nav" />
      <Split sidebar={<div />}>
        <div />
      </Split>
    </div>,
  );
  const { sidebar, content } = await panes();
  expect(content).toBeCloseTo(160, 0);
  expect(sidebar + content).toBeLessThanOrEqual(250.5);
});

test('a Split whose zone has padding lays its panes out inside the zone’s content box', async () => {
  render(
    <div className="lk-root lk-split-test-block">
      <Split sidebar={<div />} className="lk-split-test-padded">
        <div />
      </Split>
    </div>,
  );
  const { sidebar, content } = await panes();
  expect(content).toBeCloseTo(160, 0);
  expect(sidebar + content).toBeLessThanOrEqual(250.5);
});
