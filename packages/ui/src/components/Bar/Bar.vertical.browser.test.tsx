import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/faces.css';
import { cleanup, render, screen } from '@testing-library/react';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import { afterEach, expect, it } from 'vitest';
import { icon } from '@weasel-js/ui/testing/icon';
import { PrefsBar } from '@weasel-js/ui/components/PrefsBar';
import { Bar, BarField } from '@weasel-js/ui/components/Bar';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

afterEach(() => {
  cleanup();
  document.documentElement.style.removeProperty('--wzl-font-ui');
  document.documentElement.style.removeProperty('--wzl-font-numeric');
});

const panel = (name: string, extra: Partial<PrefGroup> = {}): PrefGroup => ({
  name,
  as: 'panel',
  children: { on: { kind: 'boolean', name: 'On', description: '', default: false } as PrefLeaf },
  ...extra,
});

const schema: PrefGroup = {
  name: 'Text',
  as: 'bar',
  children: { spacing: panel('Line spacing'), size: panel('Type size', { icon: icon('close') }) },
};

it("turns a vertical bar's button with no glyph to read along the bar, and shows one with a glyph by it alone", () => {
  renderWithIcons(<PrefsBar schema={schema} values={{}} orientation="vertical" label="Text" />);
  const turned = screen.getByRole('button', { name: 'Line spacing' }).getBoundingClientRect();
  expect(turned.height).toBeGreaterThan(turned.width * 2);
  const glyph = screen.getByRole('button', { name: 'Type size' }).getBoundingClientRect();
  expect(glyph.height).toBeLessThan(turned.height / 2);
});

const fields: PrefGroup = {
  name: 'Type',
  as: 'bar',
  children: {
    size: { kind: 'number', name: 'Size', description: '', default: 12 } as PrefLeaf,
    align: {
      kind: 'enum', name: 'Align', description: '', default: 'left',
      options: ['Left', 'Center', 'Right', 'Justify'].map((label) => ({ value: label.toLowerCase(), label })),
    } as PrefLeaf,
  },
};

// The kit's own faces, then a wide monospace standing in for a platform sans like Linux's DejaVu, which turned the
// number box when it was sized in characters (CI run 41564200493).
it.each([
  ['the kit\'s faces', null],
  ['a wide face', 'monospace'],
])('keeps a vertical bar to a toolbar\'s width in %s, turning a field too wide for it and leaving one that fits upright', async (_, face) => {
  if (face) {
    document.documentElement.style.setProperty('--wzl-font-ui', face);
    document.documentElement.style.setProperty('--wzl-font-numeric', face);
  } else {
    await Promise.all([document.fonts.load('13px Oswald', 'SizeLeft'), document.fonts.load("13px 'Oswald Tabular'", '0123456789')]);
    expect(document.fonts.check('13px Oswald')).toBe(true);
  }
  const { container } = renderWithIcons(<PrefsBar schema={fields} values={{}} orientation="vertical" label="Type" />);
  await new Promise((r) => requestAnimationFrame(r));
  const bar = container.querySelector<HTMLElement>('div[data-orientation="vertical"]')!;
  expect(bar.getBoundingClientRect().width).toBeLessThanOrEqual(40);
  const turned = [...bar.querySelectorAll('[data-turned]')];
  expect(turned).toHaveLength(1);
  expect(turned[0]!.textContent).toContain('Left');
});

// The resize-loop setup fails this test when measuring one field leaves the next field's observer a bar it did not settle to.
it('measures a turned field without the fields after it seeing the bar resize', async () => {
  const { size, align } = fields.children;
  renderWithIcons(<PrefsBar schema={{ ...fields, children: { align, size, again: align } } as PrefGroup} values={{}} orientation="vertical" label="Type" />);
  const heights: number[] = [];
  const bar = screen.getByRole('toolbar', { name: 'Type' });
  const observer = new ResizeObserver(() => heights.push(bar.offsetHeight));
  observer.observe(bar);
  for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r));
  observer.disconnect();
  expect(bar.querySelectorAll('[data-turned]')).toHaveLength(2);
  expect(new Set(heights).size).toBe(1);
});

it('scrolls a framed vertical bar too long for its room', () => {
  render(
    <div style={{ display: 'flex', flexDirection: 'column', height: 80 }}>
      <Bar framed orientation="vertical" label="Tall">
        {['a', 'b', 'c', 'd', 'e', 'f'].map((key) => <button key={key} type="button">{key}</button>)}
      </Bar>
    </div>,
  );
  const bar = screen.getByRole('toolbar', { name: 'Tall' });
  expect(bar.scrollHeight).toBeGreaterThan(bar.clientHeight);
  bar.scrollTop = 10;
  expect(bar.scrollTop).toBeGreaterThan(0);
});

const settle = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));

it.each([
  ['framed', { framed: true }],
  ['a band', { framed: 'band' }],
  ['segmented with a menu', { framed: 'segmented', overflow: 'menu' }],
  ['framed with a menu', { framed: true, overflow: 'menu' }],
] as const)("fits a number box inside a vertical bar's frame, %s, with no sideways scroll", async (_, frame) => {
  const { container } = render(
    <div style={{ display: 'flex', alignItems: 'flex-start', height: 300 }}>
      <Bar label="Type" orientation="vertical" {...frame}><BarField kind="number" name="Size" value={12} onChange={() => {}} /></Bar>
    </div>,
  );
  await settle();
  const bar = screen.getByRole('toolbar', { name: 'Type' });
  const style = getComputedStyle(bar);
  const inside = bar.getBoundingClientRect().right - Number.parseFloat(style.borderRightWidth) - Number.parseFloat(style.paddingRight);
  const box = container.querySelector('input')!.parentElement!.getBoundingClientRect();
  expect(container.querySelector('[data-turned]')).toBeNull();
  expect(box.right).toBeLessThanOrEqual(inside + 0.5);
  expect(bar.scrollWidth).toBeLessThanOrEqual(bar.clientWidth);
});

it('turns a field wider than the room inside a framed menu bar, though narrower than its cap', async () => {
  const { container } = render(
    <div style={{ display: 'flex', alignItems: 'flex-start', height: 300 }}>
      <Bar label="Type" orientation="vertical" framed="segmented" overflow="menu" className="edged">
        <BarField kind="string" name="N" value="" onChange={() => {}} />
      </Bar>
    </div>,
  );
  await settle();
  const bar = screen.getByRole('toolbar', { name: 'Type' });
  const style = getComputedStyle(bar);
  const cap = Number.parseFloat(style.maxInlineSize);
  const edges = ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'].reduce((sum, k) => sum + Number.parseFloat(style[k as 'paddingLeft']), 0);
  expect(style.boxSizing).toBe('border-box');
  expect(edges).toBeGreaterThan(2);
  const sheet = document.createElement('style');
  // Between the room inside and the cap.
  sheet.textContent = `.edged input[type='text'] { inline-size: ${cap - edges / 2}px !important; padding: 0 !important; border: 0 !important; }`;
  document.head.append(sheet);
  try {
    await expect.poll(() => container.querySelector('[data-turned]')).not.toBeNull();
  } finally {
    sheet.remove();
  }
});

it('keeps a wrapping vertical bar\'s second column inside its frame, and still turns a field too wide for a column', async () => {
  const { container } = render(
    <div style={{ display: 'flex', alignItems: 'flex-start', height: 100 }}>
      <Bar label="Tall" orientation="vertical" framed wrap>
        {['a', 'b', 'c', 'd', 'e', 'f'].map((key) => <button key={key} type="button" style={{ height: 28 }}>{key}</button>)}
        <BarField kind="string" name="Name" value="a" onChange={() => {}} />
      </Bar>
    </div>,
  );
  await settle();
  const bar = screen.getByRole('toolbar', { name: 'Tall' });
  const lefts = new Set(screen.getAllByRole('button').map((b) => Math.round(b.getBoundingClientRect().left)));
  expect(lefts.size).toBeGreaterThan(1);
  const right = bar.getBoundingClientRect().right;
  for (const b of screen.getAllByRole('button')) expect(b.getBoundingClientRect().right).toBeLessThanOrEqual(right);
  expect(bar.scrollWidth).toBeLessThanOrEqual(bar.clientWidth);
  expect(container.querySelector('[data-turned]')).not.toBeNull();
});

it("turns a vertical bar's name lead and a label leaf to read along it, inside its width", async () => {
  const words: PrefGroup = { name: 'Document', as: 'bar', children: { head: { kind: 'label', name: 'Alignment', description: '', default: undefined } as PrefLeaf } };
  const { container } = renderWithIcons(<PrefsBar schema={words} values={{}} orientation="vertical" label="Document" lead="label" framed />);
  await settle();
  const bar = screen.getByRole('toolbar', { name: 'Document' });
  const right = bar.getBoundingClientRect().right;
  const lead = container.querySelector<HTMLElement>('[data-bar-lead]')!;
  expect(lead).toHaveAttribute('data-turned');
  expect(screen.getByText('Alignment').closest('[data-turned]')).not.toBeNull();
  expect(lead.getBoundingClientRect().right).toBeLessThanOrEqual(right);
  expect(bar.scrollWidth).toBeLessThanOrEqual(bar.clientWidth);
});
