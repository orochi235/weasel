import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { rangeSweep, sweepUntil, valuesSweep } from '@weasel-js/ui-input';
import { Sequence } from './Sequence';

function Toggle({ id }: { id: string }) {
  const [on, setOn] = useState(false);
  return <button type="button" aria-pressed={on} onClick={() => setOn(true)}>{id}</button>;
}

describe('Sequence', () => {
  it('renders a cell per step, captioned with the sweep’s label', () => {
    render(
      <Sequence aria-label="Digits" sweep={rangeSweep({ from: 0, to: 9, step: 1 })}>
        {(d) => <span data-digit={d}>{d}</span>}
      </Sequence>,
    );
    const list = screen.getByRole('list', { name: 'Digits' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(10);
    expect(items[3]!.querySelector('[data-digit="3"]')).not.toBeNull();
    expect(items[3]!.querySelector('figcaption')).toHaveTextContent('3');
  });

  it('takes its own caption, or none', () => {
    const { rerender } = render(
      <Sequence aria-label="Sizes" sweep={valuesSweep(['sm', 'lg'])} caption={(v) => `size ${v}`}>
        {() => <i />}
      </Sequence>,
    );
    expect(screen.getAllByRole('figure')[1]!.querySelector('figcaption')).toHaveTextContent('size lg');
    rerender(
      <Sequence aria-label="Sizes" sweep={valuesSweep(['sm', 'lg'])} caption={false}>
        {() => <i />}
      </Sequence>,
    );
    expect(document.querySelector('figcaption')).toBeNull();
  });

  it('caps a sweep that does not end, and says so', () => {
    render(
      <Sequence aria-label="Evens" sweep={rangeSweep({ from: 0, to: Infinity, step: 2 })} cap={4}>
        {(n) => n}
      </Sequence>,
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
    expect(screen.getByText('Showing the first 4 steps.')).toBeInTheDocument();
  });

  it('lets Tab reach a strip, so a keyboard can scroll cells that hold nothing focusable', () => {
    const { rerender } = render(<Sequence aria-label="Digits" layout="strip" sweep={valuesSweep([1, 2])}>{(d) => d}</Sequence>);
    expect(screen.getByRole('list', { name: 'Digits' })).toHaveAttribute('tabindex', '0');
    rerender(<Sequence aria-label="Digits" sweep={valuesSweep([1, 2])}>{(d) => d}</Sequence>);
    expect(screen.getByRole('list', { name: 'Digits' })).not.toHaveAttribute('tabindex');
  });

  it('ends where `sweepUntil` says, with no cap note', () => {
    render(
      <Sequence aria-label="Squares" sweep={sweepUntil(rangeSweep({ from: 0, to: 9, step: 1 }), (n) => n * n > 10)}>
        {(n) => n * n}
      </Sequence>,
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
    expect(screen.queryByText(/Showing the first/)).toBeNull();
  });

  it('lays two sweeps out as a grid of every pairing, rows and columns labeled', () => {
    render(
      <Sequence aria-label="Pairs" sweep={valuesSweep(['a', 'b'])} across={rangeSweep({ from: 1, to: 3, step: 1 })}>
        {(row, col) => `${row}${col}`}
      </Sequence>,
    );
    const grid = screen.getByRole('table', { name: 'Pairs' });
    expect(within(grid).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['1', '2', '3']);
    expect(within(grid).getAllByRole('rowheader').map((h) => h.textContent)).toEqual(['a', 'b']);
    expect(within(grid).getAllByRole('cell').map((c) => c.textContent)).toContain('b3');
  });

  it('caps a grid by its cells, not by each axis', () => {
    const open = () => rangeSweep({ from: 0, to: Infinity, step: 1 });
    const { unmount } = render(
      <Sequence aria-label="Open" sweep={open()} across={open()} cap={16}>{(r, c) => `${r}${c}`}</Sequence>,
    );
    expect(document.querySelectorAll('tbody td')).toHaveLength(16);
    expect(screen.getByText('Showing the first 4 × 4 steps.')).toBeInTheDocument();
    unmount();
    render(
      <Sequence aria-label="Few" sweep={valuesSweep(['a', 'b'])} across={open()} cap={16}>{(r, c) => `${r}${c}`}</Sequence>,
    );
    expect(screen.getAllByRole('columnheader')).toHaveLength(8);
    expect(document.querySelectorAll('tbody td')).toHaveLength(16);
  });

  it('keeps a whole column more where its cells fit the cap', () => {
    render(
      <Sequence aria-label="Fours" sweep={valuesSweep([1, 2, 3, 4])} across={valuesSweep(['a', 'b', 'c', 'd'])} cap={12}>
        {(r, c) => `${r}${c}`}
      </Sequence>,
    );
    expect(screen.getAllByRole('rowheader')).toHaveLength(3);
    expect(screen.getAllByRole('columnheader')).toHaveLength(4);
    expect(screen.getByText('Showing the first 3 × 4 steps.')).toBeInTheDocument();
  });

  it('keeps a step\'s state with that step when the sweep around it changes', () => {
    const digits = (from: number) => rangeSweep({ from, to: 9, step: 1 });
    const { rerender } = render(<Sequence aria-label="Digits" sweep={digits(0)} caption={false}>{(d) => <Toggle id={String(d)} />}</Sequence>);
    fireEvent.click(screen.getByRole('button', { name: '5' }));
    rerender(<Sequence aria-label="Digits" sweep={digits(3)} caption={false}>{(d) => <Toggle id={String(d)} />}</Sequence>);
    expect(screen.getAllByRole('button', { pressed: true }).map((b) => b.textContent)).toEqual(['5']);
  });

  it('keeps a grid cell\'s state with its pair of steps', () => {
    const grid = (from: number) => (
      <Sequence aria-label="Pairs" sweep={rangeSweep({ from, to: 3, step: 1 })} across={valuesSweep(['a', 'b'])}>
        {(n, c) => <Toggle id={`${n}${c}`} />}
      </Sequence>
    );
    const { rerender } = render(grid(0));
    fireEvent.click(screen.getByRole('button', { name: '2b' }));
    rerender(grid(1));
    expect(screen.getAllByRole('button', { pressed: true }).map((b) => b.textContent)).toEqual(['2b']);
  });

  it('keeps two objects that share a label apart by the sweep\'s key, rows and columns alike', () => {
    interface Layer { id: string; name: string }
    const a: Layer = { id: 'a', name: 'Rectangle' };
    const b: Layer = { id: 'b', name: 'Rectangle' };
    const layers = (list: Layer[]) => valuesSweep(list, (l) => l.name, (l) => l.id);
    const Cell = ({ id }: { id: string }) => <Toggle id={id} />;
    const { rerender } = render(<Sequence aria-label="Layers" sweep={layers([a, b])} caption={false}>{(l) => <Cell id={l.id} />}</Sequence>);
    fireEvent.click(screen.getByRole('button', { name: 'a' }));
    rerender(<Sequence aria-label="Layers" sweep={layers([b])} caption={false}>{(l) => <Cell id={l.id} />}</Sequence>);
    expect(screen.getByRole('button', { name: 'b' })).toHaveAttribute('aria-pressed', 'false');
    const grid = (cols: Layer[]) => (
      <Sequence aria-label="Pairs" sweep={valuesSweep([1])} across={layers(cols)}>{(n, l) => <Cell id={`${n}${l.id}`} />}</Sequence>
    );
    rerender(grid([a, b]));
    fireEvent.click(screen.getByRole('button', { name: '1a' }));
    rerender(grid([b]));
    expect(screen.getByRole('button', { name: '1b' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('keeps each cell mounted when only the sweep\'s labels change', () => {
    const list = (unit: string) => (
      <Sequence aria-label="Lengths" sweep={valuesSweep([1, 2, 3], (v) => `${v} ${unit}`)}>{(n) => <Toggle id={String(n)} />}</Sequence>
    );
    const { rerender } = render(list('cm'));
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    rerender(list('in'));
    expect(screen.getAllByRole('button', { pressed: true }).map((b) => b.textContent)).toEqual(['2']);
    const grid = (unit: string) => (
      <Sequence aria-label="Pairs" sweep={valuesSweep([1, 2], (v) => `${v} ${unit}`)} across={valuesSweep(['a', 'b'], (v) => `${v} ${unit}`)}>
        {(n, c) => <Toggle id={`${n}${c}`} />}
      </Sequence>
    );
    rerender(grid('cm'));
    fireEvent.click(screen.getByRole('button', { name: '2b' }));
    rerender(grid('in'));
    expect(screen.getAllByRole('button', { pressed: true }).map((b) => b.textContent)).toEqual(['2b']);
  });

  it('takes a caption and a layout only for a list, which a grid would drop', () => {
    const grid = valuesSweep(['a', 'b']);
    const rows = valuesSweep([1, 2]);
    const refused = [
      // @ts-expect-error a grid labels its rows and columns and has no caption
      <Sequence key="caption" aria-label="Grid" sweep={rows} across={grid} caption={false}>{(r, c) => `${r}${c}`}</Sequence>,
      // @ts-expect-error a grid has no layout
      <Sequence key="layout" aria-label="Grid" sweep={rows} across={grid} layout="strip">{(r, c) => `${r}${c}`}</Sequence>,
    ];
    expect(refused).toHaveLength(2);
  });
});
