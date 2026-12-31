import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { PropertyField, PropertyList } from '@weasel-js/ui/components/Properties';

// Whether a glyph that hangs past the number stays inside the readout is layout, which jsdom does not do.

afterEach(cleanup);

test('a read-only number keeps the glyph its unit attaches inside its readout', () => {
  render(
    <div style={{ width: 260 }}>
      <PropertyList>
        <PropertyField kind="number" label="Angle" value={90} unit="deg" readOnly layout="inline" onChange={() => {}} />
      </PropertyList>
    </div>,
  );
  const readout = screen.getByRole('status', { name: 'Angle' });
  const glyph = readout.querySelector('[data-part="unit"]')!;
  expect(glyph.getBoundingClientRect().right).toBeLessThanOrEqual(readout.getBoundingClientRect().right + 0.5);
});

test.each(['tight', 'normal', 'loose'] as const)('a read-only number keeps the row height of its editable field in a %s list', (spacing) => {
  const field = (readOnly: boolean) => (
    <div style={{ width: 260 }} data-testid={readOnly ? 'readonly' : 'editable'}>
      <PropertyList spacing={spacing}>
        <PropertyField kind="number" label="Size" value={12} readOnly={readOnly} onChange={() => {}} />
      </PropertyList>
    </div>
  );
  render(
    <>
      {field(false)}
      {field(true)}
    </>,
  );
  const editable = screen.getByTestId('editable').getBoundingClientRect().height;
  const readOnly = screen.getByTestId('readonly').getBoundingClientRect().height;
  expect(readOnly).toBeCloseTo(editable, 0);
});

/** The pair cell holding `el`: the list's own child. */
function cellOf(el: Element): Element {
  let at = el;
  while (at.parentElement && !/listPairs/.test(at.parentElement.className)) at = at.parentElement;
  return at;
}

function textInside(readout: Element, cell: Element): void {
  const words = document.createRange();
  words.selectNodeContents(readout);
  const box = cell.getBoundingClientRect();
  for (const rect of words.getClientRects()) {
    expect(rect.left).toBeGreaterThanOrEqual(box.left - 0.5);
    expect(rect.right).toBeLessThanOrEqual(box.right + 0.5);
  }
}

test.each([
  ['block', 'multiword', 'Quarterly planning document for the north office'],
  ['block', 'unbroken', 'quarterly_planning_document_for_the_north_office'],
  ['inline', 'multiword', 'Quarterly planning document for the north office'],
  ['inline', 'unbroken', 'quarterly_planning_document_for_the_north_office'],
] as const)('a long %s %s read-only string stays inside its pair cell', (layout, _kind, value) => {
  render(
    <div style={{ width: 320 }}>
      <PropertyList pack="pairs">
        <PropertyField kind="string" label="Name" value={value} readOnly layout={layout} onChange={() => {}} />
        <PropertyField kind="string" label="Owner" value="Ann" readOnly layout={layout} onChange={() => {}} />
      </PropertyList>
    </div>,
  );
  const readout = screen.getByRole('status', { name: 'Name' });
  textInside(readout, cellOf(readout));
});

test('a short read-only value in an inline row stays on one line', () => {
  render(
    <div style={{ width: 320 }}>
      <PropertyList pack="pairs">
        <PropertyField kind="string" label="Name" value="Ann Lee" readOnly layout="inline" onChange={() => {}} />
        <PropertyField kind="number" label="Size" value={1234.5} unit="px" readOnly layout="inline" onChange={() => {}} />
      </PropertyList>
    </div>,
  );
  for (const name of ['Name', 'Size']) {
    const words = document.createRange();
    words.selectNodeContents(screen.getByRole('status', { name }));
    // One line: every box overlaps the first across the block axis, whatever its size (a unit's is smaller).
    const [first, ...rest] = [...words.getClientRects()].filter((r) => r.width > 0);
    for (const r of rest) expect(r.top < first!.bottom && first!.top < r.bottom).toBe(true);
  }
});
