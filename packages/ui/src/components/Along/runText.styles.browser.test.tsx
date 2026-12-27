import '@weasel-js/theme/tokens.css';
import { cleanup, render } from '@testing-library/react';
import { useRef, type CSSProperties, type ReactNode } from 'react';
import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { lineShape, trackRun } from '@weasel-js/geom';
import row from './runRow.module.css';
import { useRunText } from './runText';

afterEach(() => {
  cleanup();
  getSelection()?.removeAllRanges();
  for (const el of document.head.querySelectorAll('style[data-probe]')) el.remove();
});

const frame = () => new Promise((r) => requestAnimationFrame(r));
const frames = async (n: number) => { for (let i = 0; i < n; i++) await frame(); };

function sheet(css: string): HTMLStyleElement {
  const el = document.head.appendChild(document.createElement('style'));
  el.setAttribute('data-probe', '');
  el.textContent = css;
  return el;
}

const paths = () => [...document.querySelectorAll('[data-run-text-bend]')].flatMap((b) => [...b.shadowRoot!.querySelectorAll('path')].map((p) => p.getAttribute('d'))).join('|');
const copyOf = (label: Element) => label.querySelector<HTMLElement>('[data-run-text-bend]')!;
const svgOf = (label: Element) => copyOf(label).shadowRoot!.querySelector('svg')!;
const textsOf = (label: Element) => [...copyOf(label).shadowRoot!.querySelectorAll('text')];

async function settle() {
  let last = '';
  for (let i = 0; i < 30; i++) {
    await frame();
    const now = paths();
    if (now !== '' && now === last) return;
    last = now;
  }
}

const straight = trackRun(lineShape({ x: 0, y: 50 }, { x: 300, y: 50 }));

function Straight({ children, item }: { children: ReactNode; item?: CSSProperties }) {
  const root = useRef<HTMLDivElement>(null);
  useRunText(root, straight);
  return (
    <div ref={root} style={{ position: 'relative', width: 300, height: 100, fontSize: 16, background: 'white' }}>
      <span className={row.item} style={{ position: 'absolute', left: 20, top: 30, ...item }}>{children}</span>
    </div>
  );
}

function masked(node: Text): boolean {
  const mask = (CSS as unknown as { highlights: Map<string, Iterable<AbstractRange>> }).highlights.get('weasel-run-text');
  return mask !== undefined && [...mask].some((r) => r.startContainer === node && r.endOffset === node.length);
}

async function pixels(el: Element): Promise<ImageData> {
  const img = new Image();
  img.src = `data:image/png;base64,${await page.screenshot({ element: el, save: false })}`;
  await img.decode();
  const ctx = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }).getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  return ctx.getImageData(0, 0, img.width, img.height);
}

/** Pixels of `el` that are not near white: with the copies hidden, the straight glyphs that still show. */
async function straightInk(el: Element): Promise<number> {
  const hide = sheet('[data-run-text-bend] { visibility: hidden; }');
  await frame();
  const data = await pixels(el);
  hide.remove();
  let n = 0;
  for (let i = 0; i < data.data.length; i += 4) if (data.data[i]! < 220 || data.data[i + 1]! < 220 || data.data[i + 2]! < 220) n++;
  return n;
}

test.each([
  ['an inline fill', { WebkitTextFillColor: 'rgb(255, 0, 0)', color: 'rgb(0, 0, 255)' }],
  ['a text shadow', { textShadow: '3px 3px 0 rgb(255, 0, 0)' }],
] as [string, CSSProperties][])('hides the straight glyphs of a label with %s, keeping its computed style', async (_, style) => {
  const { getByTestId } = render(<Straight><span data-testid="label" style={{ ...style, fontSize: 24 }}>Name</span></Straight>);
  await settle();
  const label = getByTestId('label');
  expect(masked(label.firstChild as Text)).toBe(true);
  expect(await straightInk(label)).toBe(0);
});

test('hides the straight glyphs under an inline !important fill', async () => {
  const { getByTestId } = render(<Straight><span data-testid="label" style={{ fontSize: 24 }}>Name</span></Straight>);
  const label = getByTestId('label');
  label.style.setProperty('-webkit-text-fill-color', 'rgb(255, 0, 0)', 'important');
  await settle();
  expect(await straightInk(label)).toBe(0);
  expect(svgOf(label).style.fill).toBe('rgb(255, 0, 0)');
});

test('draws the copy in the fill the label showed, a light fill over a dark color among them', async () => {
  const { getByTestId } = render(
    <Straight><span data-testid="label" style={{ color: 'rgb(20, 20, 20)', WebkitTextFillColor: 'rgb(240, 240, 240)' }}>Name</span></Straight>,
  );
  await settle();
  expect(svgOf(getByTestId('label')).style.fill).toBe('rgb(240, 240, 240)');
});

test('leaves an inherited fill on an unbent child, and gives it to the copy', async () => {
  const { getByTestId } = render(
    <Straight>
      <span data-testid="label" style={{ color: 'rgb(0, 0, 0)', WebkitTextFillColor: 'rgb(0, 128, 0)' }}>Name<input data-testid="field" defaultValue="v" /></span>
    </Straight>,
  );
  await settle();
  expect(getComputedStyle(getByTestId('field')).webkitTextFillColor).toBe('rgb(0, 128, 0)');
  expect(svgOf(getByTestId('label')).style.fill).toBe('rgb(0, 128, 0)');
});

test('keeps a text shadow on the curved copy only, and gives a label its style back on unmount', async () => {
  const shadow = 'rgb(255, 0, 0) 3px 3px 0px';
  const { getByTestId, unmount } = render(
    <Straight><span data-testid="label" style={{ textShadow: '3px 3px 0 rgb(255, 0, 0)' }}>Name<b data-testid="child">X</b></span></Straight>,
  );
  await settle();
  const label = getByTestId('label');
  expect(getComputedStyle(label).textShadow).toBe('none');
  expect(getComputedStyle(copyOf(label)).textShadow).toBe(shadow);
  // The child's own text is bent too, so its shadow goes to its own copy.
  expect(getComputedStyle(copyOf(getByTestId('child'))).textShadow).toBe(shadow);
  const text = label.firstChild as Text;
  unmount();
  expect(label.style.textShadow).toContain('3px 3px');
  expect(label.style.getPropertyValue('--weasel-run-text-shadow')).toBe('');
  expect(label.style.getPropertyPriority('text-shadow')).toBe('');
  expect(label.hasAttribute('data-run-text-hides')).toBe(false);
  expect(masked(text)).toBe(false);
});

test('redraws a fixed-size two-line label whose line height a stylesheet rule changes', async () => {
  const { getByTestId } = render(
    <Straight><span data-testid="label" className="lh" style={{ display: 'inline-block', width: 20, height: 80 }}>alpha beta</span></Straight>,
  );
  await settle();
  const was = paths();
  sheet('.lh { line-height: 36px; }');
  await settle();
  await frames(3);
  expect(textsOf(getByTestId('label'))).toHaveLength(2);
  expect(paths()).not.toBe(was);
});

test('redraws a label whose text indent a stylesheet edit changes', async () => {
  const { getByTestId } = render(<Straight><span data-testid="label" className="ti" style={{ display: 'inline-block', width: 120 }}>Indented</span></Straight>);
  const edit = sheet('.ti { text-indent: 0; }');
  await settle();
  const label = getByTestId('label');
  edit.textContent = '.ti { text-indent: 40px; }';
  await settle();
  await frames(3);
  const range = document.createRange();
  range.selectNodeContents(label.firstChild!);
  const was = range.getBoundingClientRect();
  const text = textsOf(label)[0]!;
  const now = text.getBoundingClientRect();
  expect(Math.abs(now.left + now.width / 2 - (was.left + was.width / 2))).toBeLessThan(1.5);
});

const ELLIPSIZED: CSSProperties = { display: 'inline-block', width: 48, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' };

test('copies an ellipsized label on a rotated item as the prefix it shows and an ellipsis, inside its box', async () => {
  const { getByTestId } = render(
    <Straight item={{ transform: 'rotate(20deg)' }}><span data-testid="label" style={ELLIPSIZED}>Something rather long</span></Straight>,
  );
  await settle();
  const label = getByTestId('label');
  const [text] = textsOf(label);
  const drawn = text!.textContent!;
  expect(drawn.endsWith('…')).toBe(true);
  expect('Something rather long'.startsWith(drawn.slice(0, -1))).toBe(true);
  expect(drawn.length).toBeLessThan('Something rather long'.length);
  const box = label.getBoundingClientRect();
  const m = text!.getScreenCTM()!;
  for (let i = 0; i < text!.getNumberOfChars(); i++) {
    const p = text!.getStartPositionOfChar(i).matrixTransform(m);
    expect(p.x).toBeGreaterThan(box.left - 4);
    expect(p.x).toBeLessThan(box.right + 4);
  }
});

test('copies an ellipsized label that fits as it is', async () => {
  const { getByTestId } = render(<Straight><span data-testid="label" style={{ ...ELLIPSIZED, width: 200 }}>Short</span></Straight>);
  await settle();
  expect(textsOf(getByTestId('label'))[0]!.textContent).toBe('Short');
});

test.each(['Wi', 'iW', 'WWl'])('copies %s whole in a clipping box of its own width, upright and turned', async (word) => {
  for (const transform of ['none', 'rotate(20deg)']) {
    const { getByTestId, unmount } = render(
      <Straight item={{ transform, fontSize: 40 }}><span data-testid="label" style={{ ...ELLIPSIZED, width: 'max-content' }}>{word}</span></Straight>,
    );
    await settle();
    expect(textsOf(getByTestId('label'))[0]!.textContent, transform).toBe(word);
    unmount();
  }
});

test('truncates a right-to-left label at its own end', async () => {
  const words = 'שלום עולם רחב מאוד';
  const { getByTestId } = render(<Straight><span data-testid="label" dir="rtl" style={ELLIPSIZED}>{words}</span></Straight>);
  await settle();
  const drawn = textsOf(getByTestId('label'))[0]!.textContent!;
  expect(drawn.endsWith('…')).toBe(true);
  expect(words.startsWith(drawn.slice(0, -1))).toBe(true);
});

const SELECTED = 'rgb(255, 0, 0)';

test('draws the selected part of a copy in the selection color, and drops it when the selection clears', async () => {
  sheet(`.sel::selection { color: ${SELECTED}; }`);
  const { getByTestId } = render(<Straight><span data-testid="label" className="sel">Selectable</span></Straight>);
  await settle();
  const label = getByTestId('label');
  const node = label.firstChild as Text;
  getSelection()!.setBaseAndExtent(node, 2, node, 6);
  await frames(2);
  const [text] = textsOf(label);
  const tspan = text!.querySelector('tspan')!;
  expect(tspan.textContent).toBe('lect');
  expect(tspan.style.fill).toBe(SELECTED);
  expect(text!.textContent).toBe('Selectable');
  expect(await straightInk(label)).toBe(0);
  getSelection()!.removeAllRanges();
  await frames(2);
  expect(text!.querySelector('tspan')).toBeNull();
  expect(text!.textContent).toBe('Selectable');
});

test('draws a selection across both lines of a wrapped label', async () => {
  sheet(`.sel::selection { color: ${SELECTED}; }`);
  const { getByTestId } = render(<Straight><span data-testid="label" className="sel" style={{ display: 'inline-block', width: 20 }}>alpha beta</span></Straight>);
  await settle();
  const label = getByTestId('label');
  const node = label.firstChild as Text;
  getSelection()!.setBaseAndExtent(node, 3, node, 8);
  await frames(2);
  const spans = textsOf(label).map((t) => t.querySelector('tspan')?.textContent);
  expect(spans).toEqual(['ha', 'be']);
});

test('lays a long uppercase, tracked label whole along its path', async () => {
  const { getByTestId } = render(
    <Straight><span data-testid="label" style={{ textTransform: 'uppercase', letterSpacing: '0.3em' }}>a rather long label</span></Straight>,
  );
  await settle();
  const label = getByTestId('label');
  const text = textsOf(label)[0]!;
  const path = copyOf(label).shadowRoot!.querySelector('path')!;
  expect(text.getComputedTextLength()).toBeLessThanOrEqual(path.getTotalLength());
});
