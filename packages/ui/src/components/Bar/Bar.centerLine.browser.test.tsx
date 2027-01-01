import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/faces.css';
import type { ReactElement } from 'react';
import { cleanup } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import * as bars from './Bar.stories';
import * as overflow from './Bar.overflow.stories';
import * as fields from './fields/BarField.stories';

afterEach(cleanup);

interface Drawn { args?: object; render: (args: object) => ReactElement }
const named = ({ default: _, ...stories }: object & { default: unknown }) => Object.entries(stories) as [string, Drawn][];
const stories = [...named(bars), ...named(overflow), ...named(fields).filter(([name]) => name !== 'RowBesideBar')];
const cases = stories.flatMap(([name, story]) => (['horizontal', 'vertical'] as const).map((way) => [name, way, story] as const));

const settle = async () => {
  await document.fonts.ready;
  for (let i = 0; i < 4; i++) await new Promise((done) => requestAnimationFrame(done));
};

/** What is seen of `el`: a run of text, a glyph, or a control's box. A switch's thumb is off its center by design. */
function inkOf(el: Element): [string, DOMRect][] {
  const style = getComputedStyle(el);
  const box = el.getBoundingClientRect();
  if (style.visibility === 'hidden' || style.clipPath !== 'none' || (style.position === 'absolute' && box.width <= 1)) return [];
  if (style.position === 'fixed' || el.closest('[data-react-aria-prevent-focus], [data-testid="hidden-select-container"]')) return [];
  const ink: [string, DOMRect][] = [];
  if (el.matches('svg, button, input:not([role="switch"])') && box.width > 1 && style.opacity !== '0') ink.push([el.localName, box]);
  for (const node of el.childNodes) {
    if (node.nodeType !== Node.TEXT_NODE || !node.textContent!.trim()) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    ink.push([`“${node.textContent}”`, range.getBoundingClientRect()]);
  }
  return el.localName === 'svg' ? ink : ink.concat([...el.children].flatMap(inkOf));
}

test.each(cases)('%s, %s, keeps what it holds on one center line, inside the bar', async (_, way, story) => {
  const { container } = renderWithIcons(story.render({ ...story.args, orientation: way }));
  await settle();
  const bar = container.querySelector<HTMLElement>('[role="toolbar"], footer')!;
  const across = bar.dataset.orientation === 'vertical'
    ? (r: DOMRect) => [r.left, r.right] as const
    : (r: DOMRect) => [r.top, r.bottom] as const;
  const middle = (r: DOMRect) => (across(r)[0] + across(r)[1]) / 2;
  const [near, far] = across(bar.getBoundingClientRect());
  const wraps = getComputedStyle(bar).flexWrap === 'wrap';
  const cells = [...bar.querySelectorAll(':scope > [data-bar-item]:not([role="separator"])')].filter((c) => c.childElementCount > 0);
  expect(cells.length).toBeGreaterThan(0);
  const off: string[] = [];
  for (const cell of cells) {
    const line = wraps ? middle(cell.getBoundingClientRect()) : (near + far) / 2;
    for (const [what, box] of inkOf(cell)) {
      if (Math.abs(middle(box) - line) > 1) off.push(`${what} is ${(middle(box) - line).toFixed(1)}px off the line`);
      if (across(box)[0] < near - 0.5 || across(box)[1] > far + 0.5) off.push(`${what} runs past the bar`);
    }
  }
  expect(off).toEqual([]);
});
