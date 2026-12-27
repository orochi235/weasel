import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/faces.css';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { arcShape } from '@weasel-js/geom';
import { Along } from '@weasel-js/ui/components/Along';
import { Bar } from '@weasel-js/ui/components/Bar';
import { FitLabel } from '@weasel-js/ui/components/FitLabel';

// Which labels fit, and so which cells fold, is layout, which jsdom does not do.

beforeAll(() => document.fonts.load('16px Oswald'));

let errors: string[] = [];
const onError = (e: ErrorEvent) => {
  errors.push(e.message);
  e.preventDefault();
};
beforeEach(() => {
  errors = [];
  window.addEventListener('error', onError);
});
afterEach(() => {
  window.removeEventListener('error', onError);
  cleanup();
});

const frames = async (n = 4) => {
  for (let i = 0; i < n; i++) await new Promise((done) => requestAnimationFrame(done));
};

/** `bar` in `room` px, on a straight line or along a quarter arc that long. */
function Room({ kind, room, children }: { kind: string; room: number; children: ReactNode }) {
  if (kind === 'straight') return <div style={{ width: room, display: 'flex' }}>{children}</div>;
  return (
    <div style={{ position: 'relative', width: 900, height: 900 }}>
      <Along shape={arcShape({ center: { x: 0, y: 0 }, radius: room / (Math.PI / 2), start: 0, end: 90 })}>{children}</Along>
    </div>
  );
}

const cell = (forms: readonly string[]) => (
  <button key={forms[0]} type="button" aria-label={forms[0]} style={{ inlineSize: `${forms.length > 1 ? 'auto' : '60px'}`, blockSize: 'var(--wzl-field-h)' }}>
    <FitLabel forms={forms} />
  </button>
);
const menu = () => screen.queryByRole('dialog', { name: 'More' });
const more = () => screen.queryByRole('button', { name: 'More', hidden: true });

describe.each(['straight', 'curved'])('the open More menu of a fitted %s bar', (kind) => {
  const fitted = (cells: readonly (readonly string[])[], room: number) => (
    <Room kind={kind} room={room}><Bar label="Layout" fit overflow="menu">{cells.map(cell)}</Bar></Room>
  );
  const LABELS = [['Alignment', 'Align', 'Al'], ['Distribution', 'Distrib', 'Di'], ['Spacing', 'Space', 'Sp']];

  it('stays open as the bar grows a little, and shuts once every cell fits', async () => {
    const { rerender } = render(fitted(LABELS, 70));
    await frames();
    fireEvent.click(more()!);
    await frames();
    expect(menu()).not.toBeNull();
    for (const room of [73, 76]) {
      rerender(fitted(LABELS, room));
      await frames();
      expect(menu(), `${room}px`).not.toBeNull();
    }
    rerender(fitted(LABELS, 800));
    await frames(8);
    expect(menu()).toBeNull();
    expect(more()).toBeNull();
    expect(LABELS.map(([name]) => screen.getByRole('button', { name }).textContent)).toEqual(LABELS.map(([name]) => name));
    expect(errors).toEqual([]);
  });

  it('stays open where the cells it holds have the only labels with a shorter form', async () => {
    render(fitted([['one'], ['two'], LABELS[0]!, LABELS[1]!], 160));
    await frames();
    expect(more()).not.toBeNull();
    fireEvent.click(more()!);
    await frames();
    expect(menu()).not.toBeNull();
    expect(menu()!.textContent).toContain('Alignment');
    expect(errors).toEqual([]);
  });
});
