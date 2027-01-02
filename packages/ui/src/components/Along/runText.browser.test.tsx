import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/fonts.css';
import { cleanup, render, screen } from '@testing-library/react';
import { useRef, type ReactNode } from 'react';
import { afterEach, expect, test } from 'vitest';
import { lineShape, trackRun } from '@weasel-js/geom';
import { SegmentedBar } from '../Segmented';
import { Along } from './Along';
import row from './runRow.module.css';
import { useRunText } from './runText';

afterEach(cleanup);

const frame = () => new Promise((r) => requestAnimationFrame(r));

async function settle() {
  let last = '';
  for (let i = 0; i < 30; i++) {
    await frame();
    const now = [...document.querySelectorAll('[data-run-text-bend] path')].map((el) => el.getAttribute('d')).join('|');
    if (now !== '' && now === last) return;
    last = now;
  }
}

/** Whether `node`'s glyphs are under the mask highlight. */
function masked(node: Text): boolean {
  const mask = (CSS as unknown as { highlights: Map<string, Iterable<AbstractRange>> }).highlights.get('weasel-run-text');
  return mask !== undefined && [...mask].some((r) => r.startContainer === node && r.endOffset === node.length);
}

/** The client point of each glyph's start on its baseline. */
function glyphs(text: SVGTextElement): DOMPoint[] {
  const m = text.getScreenCTM()!;
  return Array.from({ length: text.getNumberOfChars() }, (_, i) => text.getStartPositionOfChar(i).matrixTransform(m));
}

/** Two segmented bars on opposite arcs of one 320 px circle. */
function ArcBars() {
  const bar = (label: string, at: number, words: string[]) => (
    <Along arc={{ at, span: '120deg', direction: 'cw', inset: 24 }}>
      <SegmentedBar aria-label={label} items={words.map((w) => ({ value: w, label: w }))} value={words[0]!} onChange={() => {}} />
    </Along>
  );
  return (
    <div style={{ position: 'relative', width: 320, height: 320 }}>
      {bar('Tool', 0, ['Move', 'Scale', 'Rotate', 'Skew'])}
      {bar('Style', 180, ['Bold', 'Italic', 'Under'])}
    </div>
  );
}

function circle() {
  const box = screen.getByRole('radiogroup', { name: 'Tool' }).parentElement!.parentElement!.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

test('every label on an arc is drawn along a circle concentric with it, where its own text sits', async () => {
  render(<ArcBars />);
  await settle();
  const c = circle();
  const bends = [...document.querySelectorAll<HTMLElement>('[data-run-text-bend]')];
  expect(bends.length).toBeGreaterThan(2);
  for (const bend of bends) {
    const text = bend.shadowRoot!.querySelector('text')!;
    const label = bend.previousSibling as Text;
    expect(text.textContent).toBe(label.data);
    // The copy is no part of the item's own text.
    expect(label.parentElement!.textContent).not.toContain(label.data + label.data);
    expect(masked(label)).toBe(true);
    const radii = glyphs(text).map((p) => Math.hypot(p.x - c.x, p.y - c.y));
    for (const r of radii) expect(r).toBeCloseTo(radii[0]!, 0);
    // The copy is centered where the hidden text is.
    const range = document.createRange();
    range.selectNodeContents(label);
    const was = range.getBoundingClientRect();
    const now = text.getBoundingClientRect();
    expect(Math.abs(now.left + now.width / 2 - (was.left + was.width / 2))).toBeLessThan(1.5);
    expect(Math.abs(now.top + now.height / 2 - (was.top + was.height / 2))).toBeLessThan(1.5);
  }
});

const straight = trackRun(lineShape({ x: 0, y: 50 }, { x: 300, y: 50 }));

/** One run item, its text bent along a straight run across a 300 × 100 root. */
function Straight({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useRunText(root, straight);
  return (
    <div ref={root} style={{ position: 'relative', width: 300, height: 100, fontSize: 16 }}>
      <span className={row.item} style={{ position: 'absolute', left: 20, top: 30 }}>{children}</span>
    </div>
  );
}

const TRANSPARENT = 'rgba(0, 0, 0, 0)';

test("a label's generated content keeps its glyphs while its text is drawn along the run", async () => {
  const style = document.head.appendChild(document.createElement('style'));
  style.textContent = '[data-required]::after { content: "*"; }';
  try {
    render(<Straight><span data-required="">Name</span></Straight>);
    await settle();
    const label = document.querySelector<HTMLElement>('[data-required]')!;
    expect(masked(label.firstChild as Text)).toBe(true);
    expect(getComputedStyle(label).webkitTextFillColor).not.toBe(TRANSPARENT);
    expect(getComputedStyle(label, '::after').webkitTextFillColor).not.toBe(TRANSPARENT);
  } finally {
    style.remove();
  }
});

test('a label constrained to wrap is drawn a line at a time, each line along its own path', async () => {
  // Narrower than either word, so each takes a line of its own.
  render(<Straight><span style={{ display: 'inline-block', width: 20 }}>alpha beta</span></Straight>);
  await settle();
  const range = document.createRange();
  range.selectNodeContents(screen.getByText('alpha beta').firstChild!);
  expect(range.getClientRects().length).toBe(2);
  const bend = document.querySelector('[data-run-text-bend]')!;
  const lines = [...bend.shadowRoot!.querySelectorAll('textPath')].map((el) => el.textContent);
  expect(lines).toEqual(['alpha', 'beta']);
  expect(bend.shadowRoot!.querySelectorAll('path')).toHaveLength(2);
});

test('restores a curved copy when its source survives replacement of the label contents', async () => {
  const { getByTestId } = render(<Straight><span data-testid="label">Name</span></Straight>);
  const label = getByTestId('label');
  const source = label.firstChild!;
  const copy = label.querySelector('[data-run-text-bend]')!;
  expect(copy).not.toBeNull();

  label.replaceChildren(source);

  await expect.poll(() => label.querySelector('[data-run-text-bend]')).not.toBeNull();
  expect(label.querySelector('[data-run-text-bend]')).not.toBe(copy);
});

test('lays a transformed caption along the run in the caption’s own coordinate frame', async () => {
  const { getByTestId } = render(
    <Straight>
      <span data-testid="caption" style={{ display: 'inline-block', transform: 'rotate(30deg) scale(1.2)' }}>Caption</span>
    </Straight>,
  );
  const caption = getByTestId('caption');
  await expect.poll(() => caption.querySelector('[data-run-text-bend]')).not.toBeNull();
  const copy = caption.querySelector('[data-run-text-bend]')!;
  const starts = glyphs(copy.shadowRoot!.querySelector('text')!);
  expect(starts).toHaveLength(7);
  for (const start of starts) expect(start.y).toBeCloseTo(starts[0]!.y, 0);
});

test('keeps significant spaces on each line of a curved label', async () => {
  const { getByTestId } = render(
    <Straight><span data-testid="spaced" style={{ whiteSpace: 'pre-wrap' }}>{'One\n  Two  words'}</span></Straight>,
  );
  const label = getByTestId('spaced');
  const lines = () => label.querySelector('[data-run-text-bend]')?.shadowRoot?.querySelectorAll('text');
  await expect.poll(() => lines()?.length).toBe(2);
  const second = lines()![1]!;
  expect(second.textContent).toBe('  Two  words');
  expect(second.getNumberOfChars()).toBe('  Two  words'.length);
});

test('keeps distinct baselines for wrapped text at half its font size', async () => {
  render(<Straight><span style={{ display: 'inline-block', width: 45, font: '16px/8px monospace' }}>one two</span></Straight>);
  await settle();
  const bend = document.querySelector('[data-run-text-bend]')!;
  expect([...bend.shadowRoot!.querySelectorAll('textPath')].map((el) => el.textContent)).toEqual(['one', 'two']);
});

test('recovers curved text when a transform opens the row', async () => {
  const { getByTestId } = render(
    <div data-testid="panel" style={{ transform: 'scale(0)' }}><Straight>Opening</Straight></div>,
  );
  const panel = getByTestId('panel');
  await frame();
  expect(panel.querySelector('[data-run-text-bend]')).toBeNull();
  panel.animate([{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { duration: 100, fill: 'forwards' });
  await expect.poll(() => panel.querySelector('[data-run-text-bend]')).not.toBeNull();
});
