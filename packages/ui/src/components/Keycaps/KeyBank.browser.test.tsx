import '@weasel-js/theme/tokens.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { KeyBank, KeyCap } from '@weasel-js/ui/components/Keycaps';

afterEach(cleanup);

const KEY = { width: 'calc(1.4 * var(--wzl-control-h-xs))', minWidth: 0, padding: '0 2px' };

function sizes(container: HTMLElement): Record<string, number> {
  const out: Record<string, number> = {};
  for (const kbd of container.querySelectorAll('kbd')) out[kbd.textContent!] = parseFloat(getComputedStyle(kbd).fontSize);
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
  const px = banked.map((k) => parseFloat(getComputedStyle(k).fontSize));
  expect(px[0]).toBeLessThan(parseFloat(getComputedStyle(loose!).fontSize));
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
  const px = [...container.querySelectorAll('kbd')].map((k) => parseFloat(getComputedStyle(k).fontSize));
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
  const [loose, shrunk, nested] = [...container.querySelectorAll('kbd')].map((k) => parseFloat(getComputedStyle(k).fontSize));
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
