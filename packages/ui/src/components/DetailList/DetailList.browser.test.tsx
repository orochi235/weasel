import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/fonts.css';
import { cleanup, render, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, expect, test } from 'vitest';
import type { Grade } from '@weasel-js/theme';
import { DetailList, DetailRow, type DetailListValues } from '@weasel-js/ui/components/DetailList';

interface Row { label: string; value?: ReactNode; grade?: Grade; values?: DetailListValues }

/** A figures list, as a lab's readout of measurements sets one. */
function Figures({ rows }: { rows: readonly Row[] }) {
  return (
    <DetailList values="figures">
      {rows.map((r) => <DetailRow key={r.label} label={r.label} grade={r.grade} values={r.values}>{r.value}</DetailRow>)}
    </DetailList>
  );
}

function must<T>(el: T | null): T {
  if (el == null) throw new Error('expected an element');
  return el;
}

// Right alignment, the figure column's minimum width and a height that holds
// while values come and go are all layout, which only a real browser has.

afterEach(cleanup);

const FIGURE_SPACE = ' ';

const rows = (withValues: boolean): Row[] => [
  {
    label: 'Lock margin',
    value: withValues ? <span data-v>locked +47.9°</span> : undefined,
    grade: 'success',
  },
  { label: 'Score', value: withValues ? <span data-v>{`${FIGURE_SPACE}0.145`}</span> : undefined },
  { label: 'Error', value: withValues ? <span data-v>12.345</span> : undefined, grade: 'danger' },
];

const box = (el: Element) => el.getBoundingClientRect();

test('values sit right-aligned at the edge of the list', () => {
  const { container } = render(
    <div style={{ width: 320 }}>
      <Figures rows={rows(true)} />
    </div>,
  );
  const dl = must(container.querySelector('dl'));
  const values = [...container.querySelectorAll('[data-v]')];
  expect(values).toHaveLength(3);
  for (const v of values) expect(Math.abs(box(v).right - box(dl).right)).toBeLessThan(0.5);
  expect(box(values[0]).width).not.toBeCloseTo(box(values[2]).width, 0);
});

test('figures are equal width, so padding lines a column up on the decimal point', async () => {
  // 1 and 8 differ in width wherever digits are proportional, as they are in
  // the theme's display face, which has no tabular figures to switch on.
  const { container } = render(
    <div style={{ width: 320, fontFamily: 'var(--wzl-font-display)' }}>
      <Figures
        rows={[
          { label: 'a', value: <span data-v>{`${FIGURE_SPACE}1.111`}</span> },
          { label: 'b', value: <span data-v>88.888</span> },
        ]}
      />
    </div>,
  );
  await document.fonts.ready;
  const [narrow, wide] = [...container.querySelectorAll('[data-v]')];
  expect(Math.abs(box(narrow).width - box(wide).width)).toBeLessThan(0.5);
});

test('the value column holds a minimum width in a shrink-wrapped list', () => {
  const { container } = render(
    <div style={{ width: 'max-content' }}>
      <Figures rows={[{ label: 'n', value: <span data-v>1</span> }]} />
    </div>,
  );
  const digit = box(must(container.querySelector('[data-v]'))).width;
  const dd = box(must(container.querySelector('dd'))).width;
  expect(dd).toBeGreaterThanOrEqual(8 * digit - 0.5);
});

test('rows keep their place and the list its height while values are absent', () => {
  const { container, rerender } = render(
    <div style={{ width: 320 }}>
      <Figures rows={rows(true)} />
    </div>,
  );
  const dl = () => must(container.querySelector('dl'));
  const rowHeights = () => [...dl().children].map((r) => box(r).height);
  const withValues = { list: box(dl()).height, rows: rowHeights() };
  rerender(
    <div style={{ width: 320 }}>
      <Figures rows={rows(false)} />
    </div>,
  );
  expect(dl().querySelectorAll('[data-empty]')).toHaveLength(3);
  expect(box(dl()).height).toBeCloseTo(withValues.list, 1);
  expect(rowHeights()).toEqual(withValues.rows);
});

test('a grade dot is drawn before its value, on the same line', () => {
  const { container } = render(
    <div style={{ width: 320 }}>
      <Figures rows={rows(true)} />
    </div>,
  );
  const dd = must(container.querySelector('dd'));
  const dot = box(must(dd.querySelector('[aria-hidden]')));
  const value = box(must(dd.querySelector('[data-v]')));
  expect(dot.width).toBeGreaterThan(0);
  expect(dot.right).toBeLessThanOrEqual(value.left);
  expect(dot.top).toBeGreaterThanOrEqual(value.top - 1);
  expect(dot.bottom).toBeLessThanOrEqual(value.bottom + 1);
});

test('a text row wraps inside a figures list instead of overflowing it', () => {
  const { container } = render(
    <div style={{ width: 300, fontFamily: 'var(--wzl-font-display)' }}>
      <Figures
        rows={[
          { label: 'Score', value: <span data-v>0.145</span> },
          {
            label: 'Sides',
            value: (
              <span data-t>
                1 flat, 2 tab, 3 blank, 4 blank, 5 flat, 6 tab, 7 blank, 8 blank, 9 flat
              </span>
            ),
            values: 'text',
          },
        ]}
      />
    </div>,
  );
  const dl = must(container.querySelector('dl'));
  expect(dl.scrollWidth).toBeLessThanOrEqual(dl.clientWidth);
  const text = must(container.querySelector('[data-t]'));
  expect(box(text).right).toBeLessThanOrEqual(box(dl).right + 0.5);
  expect(box(text).height).toBeGreaterThan(
    box(must(container.querySelector('[data-v]'))).height * 1.5,
  );
  expect(
    Math.abs(box(must(container.querySelector('[data-v]'))).right - box(dl).right),
  ).toBeLessThan(0.5);
});

test('columns="auto" sets rows two to a line once the list is wide enough, and one to a line below that', () => {
  const list = (width: number) => render(
    <div style={{ width }}>
      <DetailList columns="auto">
        <DetailRow label="one"><span data-v>1</span></DetailRow>
        <DetailRow label="two"><span data-v>2</span></DetailRow>
        <DetailRow label="three"><span data-v>3</span></DetailRow>
      </DetailList>
    </div>,
  ).container;
  const [a, b, c] = [...list(640).querySelectorAll('[data-v]')];
  expect(Math.abs(box(a!).top - box(b!).top)).toBeLessThan(0.5);
  expect(box(b!).left).toBeGreaterThan(box(a!).right);
  expect(box(c!).top).toBeGreaterThan(box(a!).bottom - 0.5);
  const [x, y] = [...list(280).querySelectorAll('[data-v]')];
  expect(box(y!).top).toBeGreaterThan(box(x!).bottom - 0.5);
});

test('columns="auto" in a parent sized by its content keeps its content\'s width', () => {
  const { container } = render(
    <div style={{ display: 'inline-block' }}>
      <DetailList columns="auto">
        <DetailRow label="one"><span data-v>a value wide enough to read</span></DetailRow>
      </DetailList>
    </div>,
  );
  expect(box(must(container.querySelector('dl'))).width).toBeGreaterThan(box(must(container.querySelector('[data-v]'))).width);
});

test('a block figures list sets each label above its value', () => {
  const { container } = render(
    <div style={{ width: 320 }}>
      <DetailList layout="block" values="figures">
        <DetailRow label="Score"><span data-v>0.145</span></DetailRow>
      </DetailList>
    </div>,
  );
  const label = must(container.querySelector('dt'));
  const value = must(container.querySelector('[data-v]'));
  expect(box(value).top).toBeGreaterThanOrEqual(box(label).bottom - 0.5);
});

test('a figures row in a text list keeps its floor and gives the label track the squeeze', () => {
  const { container } = render(
    <div style={{ width: 160 }}>
      <DetailList>
        <DetailRow label="Largest error seen across the last run"><span data-t>text</span></DetailRow>
        <DetailRow label="Error" values="figures"><span data-v>12.345</span></DetailRow>
      </DetailList>
    </div>,
  );
  const dl = must(container.querySelector('dl'));
  const figure = must(container.querySelector('[data-v]')).closest('dd')!;
  expect(box(figure).right).toBeLessThanOrEqual(box(dl).right + 0.5);
  expect(box(figure).width).toBeGreaterThanOrEqual(parseFloat(getComputedStyle(figure).minWidth) - 0.5);
});

test('columns="auto" keeps one pair a line until two pairs\' labels, figure floors, and gaps fit', () => {
  const { container } = render(
    <div style={{ width: 340, ['--wzl-params-label-width' as string]: '10em' }}>
      <DetailList columns="auto" values="figures">
        <DetailRow label="one"><span data-v>1.000</span></DetailRow>
        <DetailRow label="two"><span data-v>2.000</span></DetailRow>
      </DetailList>
    </div>,
  );
  const dl = must(container.querySelector('dl'));
  expect(dl.scrollWidth).toBeLessThanOrEqual(dl.clientWidth);
  const [a, b] = [...container.querySelectorAll('[data-v]')];
  expect(box(b!).top).toBeGreaterThan(box(a!).bottom - 0.5);
});

test('a grade dot leaves the label on its value text\'s baseline', () => {
  const { container } = render(
    <div style={{ width: 320 }}>
      <DetailList>
        <DetailRow label="Plain"><span data-v>locked</span></DetailRow>
        <DetailRow label="Graded" grade="success"><span data-v>locked</span></DetailRow>
      </DetailList>
    </div>,
  );
  const offset = (row: Element) => {
    const label = document.createRange();
    label.selectNodeContents(must(row.querySelector('dt')));
    return label.getBoundingClientRect().bottom - box(must(row.querySelector('[data-v]'))).bottom;
  };
  const [plain, graded] = [...must(container.querySelector('dl')).children];
  expect(offset(graded!)).toBeCloseTo(offset(plain!), 0);
});

test.each([false, true])('long block figures stay inside the list with wrapped JSX %s', (wrapped) => {
  const value = '−123,456,789.123 kg';
  const { container } = render(<div style={{ width: 60 }}>
    <DetailList layout="block" values="figures">
      <DetailRow label="Mass">{wrapped ? <span>{value}</span> : value}</DetailRow>
    </DetailList>
  </div>);
  const list = must(container.querySelector('dl'));
  const range = document.createRange();
  range.selectNodeContents(must(list.querySelector('dd')));
  for (const line of Array.from(range.getClientRects())) {
    expect(line.left).toBeGreaterThanOrEqual(box(list).left - 0.5);
    expect(line.right).toBeLessThanOrEqual(box(list).right + 0.5);
  }
});

test('auto columns respond to row contents and to width after a title remount', async () => {
  const ui = (label: string, value: string, width = 360, title?: string) => (
    <div style={{ width }}>
      <DetailList columns="auto" values="figures" title={title}>
        <DetailRow label={<span>{label}</span>}><span>{value}</span></DetailRow>
        <DetailRow label="B">{value}</DetailRow>
      </DetailList>
    </div>
  );
  const { container, rerender } = render(ui('A', '1'));
  const twoUp = () => must(container.querySelector('dl')).hasAttribute('data-two-up');
  await waitFor(() => expect(twoUp()).toBe(true));
  rerender(ui('LongUnbrokenLabelMeasurement'.repeat(2), '1'));
  await waitFor(() => expect(twoUp()).toBe(false));
  rerender(ui('A', '−123,456,789,012,345,678.123 kg'));
  await waitFor(() => expect(twoUp()).toBe(false));
  rerender(ui('A', '1', 360, 'Measures'));
  await waitFor(() => expect(twoUp()).toBe(true));
  rerender(ui('A', '1', 250, 'Measures'));
  await waitFor(() => expect(twoUp()).toBe(false));
});

test('auto columns count both label rails and nonshrinking values', async () => {
  const ui = (image: boolean) => (
    <div style={{ width: 360 }}>
      <DetailList columns="auto">
        <DetailRow label={<span style={{ width: 200 }}>Wide label</span>}>
          {image ? <img alt="" width="200" height="12" /> : '1'}
        </DetailRow>
        <DetailRow label="B">2</DetailRow>
      </DetailList>
    </div>
  );
  const { container, rerender } = render(ui(false));
  const twoUp = () => must(container.querySelector('dl')).hasAttribute('data-two-up');
  await waitFor(() => expect(twoUp()).toBe(true));
  rerender(ui(true));
  await waitFor(() => expect(twoUp()).toBe(false));
});

test('auto columns measure the inline axis and respond to inherited label widths', async () => {
  const { container } = render(
    <div style={{ writingMode: 'vertical-rl', inlineSize: 400, blockSize: 200 }}>
      <DetailList columns="auto">
        <DetailRow label="A">1</DetailRow>
        <DetailRow label="B">2</DetailRow>
      </DetailList>
    </div>,
  );
  const twoUp = () => must(container.querySelector('dl')).hasAttribute('data-two-up');
  await waitFor(() => expect(twoUp()).toBe(true));
  const host = container.firstElementChild as HTMLElement;
  host.style.setProperty('--wzl-params-label-width', '210px');
  await waitFor(() => expect(twoUp()).toBe(false));
});
