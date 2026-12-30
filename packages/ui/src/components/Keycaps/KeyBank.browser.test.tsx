import '@weasel-js/theme/tokens.css';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { IconRegistryProvider } from '@weasel-js/icons/react';
import { KeyBank, KeyCap } from '@weasel-js/ui/components/Keycaps';
import { icons as uiIcons } from '../../icons.table';

afterEach(cleanup);

const KEY = { width: 'calc(1.4 * var(--wzl-control-h-xs))', minWidth: 0, padding: '0 2px' };

const scaleOf = (container: HTMLElement) => Number((container.querySelector('kbd')!.parentElement!).style.getPropertyValue('--key-legend-scale'));
const fontPx = (el: Element) => parseFloat(getComputedStyle(el).fontSize);
const legendOf = (key: Element) => key.firstElementChild!;
const legendPx = (key: Element) => fontPx(legendOf(key)) * Number(getComputedStyle(legendOf(key)).zoom);

function sizes(container: HTMLElement): Record<string, number> {
  const out: Record<string, number> = {};
  for (const kbd of container.querySelectorAll('kbd')) out[kbd.textContent!] = legendPx(kbd);
  return out;
}

test('Ins, Home, and End print at one size, small enough for the widest', async () => {
  const { container } = render(
    <>
      <KeyCap label="Home" />
      <KeyBank>
        {['Insert', 'Home', 'End'].map((k) => <KeyCap key={k} label={k} style={KEY} />)}
      </KeyBank>
    </>,
  );
  await document.fonts.ready;
  const [loose, ...banked] = [...container.querySelectorAll('kbd')];
  expect(banked.map((k) => k.textContent)).toEqual(['Ins', 'Home', 'End']);
  const px = banked.map((k) => legendPx(k));
  expect(px[0]).toBeLessThan(legendPx(loose!));
  expect(new Set(px).size).toBe(1);
  const home = banked[1]!;
  expect(home.scrollWidth).toBeLessThanOrEqual(home.clientWidth);
});

test('a function key in a bank prints at its neighbors\' size, though a loose one prints smaller', async () => {
  const { container } = render(
    <>
      <KeyCap label="Esc" />
      <KeyCap label="F1" />
      <KeyBank>
        {['Esc', 'F1', 'F12'].map((k) => <KeyCap key={k} label={k} style={KEY} />)}
      </KeyBank>
    </>,
  );
  await document.fonts.ready;
  const px = [...container.querySelectorAll('kbd')].map((k) => legendPx(k));
  expect(px[1]).toBeLessThan(px[0]!);
  expect(px[2]).toBe(px[3]);
  expect(px[3]).toBe(px[4]);
});

test('a key on a two-line spelling sizes itself; the rest still share one size', async () => {
  const { container } = render(
    <KeyBank wrap>
      {['Insert', 'Home', 'PgUp'].map((k) => <KeyCap key={k} label={k} style={KEY} />)}
    </KeyBank>,
  );
  await document.fonts.ready;
  const px = sizes(container);
  expect(Object.keys(px)).toEqual(['Ins', 'Home', 'Pg\nUp']);
  expect(px['Ins']).toBe(px['Home']);
  expect(container.querySelector('kbd[data-wrapped]')?.textContent).toBe('Pg\nUp');
});

test('with wrap off, no key prints two lines', async () => {
  const { container } = render(
    <KeyBank>
      {['PgUp', 'PgDn', 'Backspace'].map((k) => <KeyCap key={k} label={k} style={KEY} />)}
    </KeyBank>,
  );
  await document.fonts.ready;
  expect(container.querySelector('kbd[data-wrapped]')).toBeNull();
  expect(Object.keys(sizes(container)).some((l) => l.includes('\n'))).toBe(false);
});

test('a bank nested in a shrunk one prints a key it need not shrink at full size', async () => {
  const { container } = render(
    <>
      <KeyCap label="Tab" />
      <KeyBank>
        <KeyCap label="Home" style={KEY} />
        <KeyBank>
          <KeyCap label="Tab" />
        </KeyBank>
      </KeyBank>
    </>,
  );
  await document.fonts.ready;
  const [loose, shrunk, nested] = [...container.querySelectorAll('kbd')].map((k) => legendPx(k));
  expect(shrunk).toBeLessThan(loose!);
  expect(nested).toBe(loose);
});

test('a two-line legend breaks only where it is written to', async () => {
  const { container } = render(<KeyBank><KeyCap label={'Page Up\nNext'} style={{ width: 24 }} /></KeyBank>);
  await document.fonts.ready;
  const text = document.createTreeWalker(container.querySelector('kbd')!, NodeFilter.SHOW_TEXT).nextNode()!;
  const range = document.createRange();
  range.selectNodeContents(text);
  expect(new Set([...range.getClientRects()].filter((r) => r.width > 1).map((r) => Math.round(r.top))).size).toBe(2);
});

test('an explicit font size is the size a bank shrinks a key from', async () => {
  const tree = (fontSize: number | string, width = 42, height?: number) => (
    <div style={{ fontSize: 20 }}><KeyBank minScale={0.1}><KeyCap label="Page Up" style={{ width, height, fontSize }} /></KeyBank></div>
  );
  const { container, rerender } = render(tree(18));
  await document.fonts.ready;
  const kbd = container.querySelector('kbd')!;
  const scale = scaleOf(container);
  expect(scale).toBeLessThan(1);
  expect(legendPx(kbd)).toBeCloseTo(18 * scale, 3);
  rerender(tree(18, 43));
  await vi.waitFor(() => expect(scaleOf(container)).toBeGreaterThan(scale));
  for (const [size, px] of [['0.9em', 18], ['90%', 18], ['larger', 24], ['inherit', 20], ['medium', 16]] as const) {
    rerender(tree(size, 300, 60));
    expect([size, legendPx(kbd)]).toEqual([size, expect.closeTo(px, 1)]);
  }
});

test('an icon legend follows a font size given in ems', () => {
  const { container } = render(
    <IconRegistryProvider icons={uiIcons}><div style={{ fontSize: 10 }}><KeyCap label="⌘" style={{ fontSize: '2em' }} /></div></IconRegistryProvider>,
  );
  expect(parseFloat(getComputedStyle(container.querySelector('svg')!).width)).toBeCloseTo(25, 1);
});

test('a key whose padding uses up its width shrinks its bank to the floor', () => {
  const { container } = render(<KeyBank><KeyCap label="Home" style={{ width: 14, padding: '0 8px' }} /></KeyBank>);
  expect(scaleOf(container)).toBe(0.6);
});

test('a symbol is measured as its icon only while an icon table can draw it', async () => {
  const key = <KeyBank><KeyCap label="⌘" fixed style={{ width: 17, fontSize: 14 }} /></KeyBank>;
  const bare = render(key);
  const drawn = render(<IconRegistryProvider icons={uiIcons}>{key}</IconRegistryProvider>);
  await document.fonts.ready;
  const asIcon = 15 / (14 * 1.25);
  expect(scaleOf(drawn.container)).toBeCloseTo(asIcon, 2);
  expect(scaleOf(bare.container)).toBeGreaterThan(asIcon + 0.05);

  const late = render(<IconRegistryProvider>{key}</IconRegistryProvider>);
  expect(scaleOf(late.container)).toBe(scaleOf(bare.container));
  late.rerender(<IconRegistryProvider icons={uiIcons}>{key}</IconRegistryProvider>);
  await act(async () => {});
  expect(late.container.querySelector('svg')).not.toBeNull();
  expect(scaleOf(late.container)).toBeCloseTo(asIcon, 2);
});

test('a fixed key fits again when its inherited type changes, though its box does not', async () => {
  const { container } = render(<div><KeyBank><KeyCap label="Home" className="face" style={KEY} /></KeyBank></div>);
  await document.fonts.ready;
  const host = container.firstElementChild as HTMLElement;
  const kbd = container.querySelector('kbd')!;
  const before = scaleOf(container);
  host.style.letterSpacing = '-1px';
  await vi.waitFor(() => expect(scaleOf(container)).toBeGreaterThan(before));
  host.style.letterSpacing = '';
  await vi.waitFor(() => expect(scaleOf(container)).toBe(before));
  host.style.setProperty('--wzl-font-size-sm', '9px');
  await vi.waitFor(() => expect(scaleOf(container)).toBeGreaterThan(before));
  expect(kbd.textContent).toBe('Home');
  expect(kbd.innerText).toBe('Home');
});

test('what a fixed key measures its type by adds nothing to scroll to', async () => {
  const { container } = render(
    <div style={{ width: 40, height: 40, overflow: 'auto' }}>
      <KeyBank spellings={{ 'A very long legend': ['A'] }}><KeyCap label="A very long legend" style={{ width: 30 }} /></KeyBank>
    </div>,
  );
  await document.fonts.ready;
  const host = container.firstElementChild as HTMLElement;
  expect(host.querySelector('kbd')!.textContent).toBe('A');
  expect([host.scrollWidth, host.scrollHeight]).toEqual([40, 40]);
});

test.each(['0.8em', '8px'])('a bank scales inherited %s tracking with the legend', async (letterSpacing) => {
  const loops: Event[] = [];
  const onError = (e: Event) => loops.push(e);
  window.addEventListener('error', onError);
  const { container } = render(
    <KeyBank minScale={0.1}><KeyCap label="Home" style={{ width: 30, letterSpacing }} /></KeyBank>,
  );
  await document.fonts.ready;
  const kbd = container.querySelector('kbd')!;
  const legend = legendOf(kbd);
  const full = getComputedStyle(legend).letterSpacing;
  expect(full).toBe(getComputedStyle(kbd).letterSpacing);
  expect(scaleOf(container)).toBeLessThan(1);
  const settled = async () => {
    const at = scaleOf(container);
    await new Promise((r) => setTimeout(r, 100));
    return scaleOf(container) === at;
  };
  await vi.waitFor(async () => expect(await settled()).toBe(true));
  expect(kbd.scrollWidth).toBeLessThanOrEqual(kbd.clientWidth);
  const width = legend.getBoundingClientRect().width;
  kbd.style.setProperty('--key-legend-scale', '1');
  expect(width).toBeCloseTo(legend.getBoundingClientRect().width * scaleOf(container), 1);
  window.removeEventListener('error', onError);
  expect(loops).toEqual([]);
});

test("the type probe's size holds still at every scale", async () => {
  const { container } = render(<KeyBank><KeyCap label="Home" style={{ width: 60, padding: 0 }} /></KeyBank>);
  await document.fonts.ready;
  const bank = container.querySelector('kbd')!.parentElement!;
  const probe = container.querySelector('[data-legend]')!;
  const widths = new Set<string>();
  for (let k = 600; k <= 1000; k++) {
    bank.style.setProperty('--key-legend-scale', String(k / 1000));
    widths.add(getComputedStyle(probe).width);
  }
  expect([...widths]).toHaveLength(1);
});

test('the original key keeps its spoken name when the bank abbreviates its legend', () => {
  const { findByRole } = render(
    <IconRegistryProvider icons={uiIcons}>
      <KeyBank spellings={{ '↑': ['I'] }}><KeyCap label="↑" style={{ width: 10 }} /></KeyBank>
    </IconRegistryProvider>,
  );
  return expect(findByRole('img', { name: 'Up Arrow' })).resolves.toHaveTextContent('I');
});

test('the browser resolves absolute and variable font sizes in a themed root', () => {
  const root = document.documentElement;
  const previous = root.style.fontSize;
  root.style.fontSize = '24px';
  try {
    const { container } = render(
      <div style={{ fontSize: 30 }}>
        <span style={{ fontSize: 'medium' }} /><KeyCap label="M" style={{ fontSize: 'medium' }} />
        <span style={{ fontSize: 'small' }} /><KeyCap label="S" style={{ fontSize: 'var(--test-key-size, small)' }} />
      </div>,
    );
    for (const key of container.querySelectorAll('kbd')) {
      expect(fontPx(key)).toBe(fontPx(key.previousElementSibling!));
    }
  } finally {
    root.style.fontSize = previous;
  }
});
