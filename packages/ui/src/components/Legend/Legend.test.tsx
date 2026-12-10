import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Legend } from './Legend';

const css = readFileSync(resolve(__dirname, 'Legend.module.css'), 'utf8');

const entries = [
  { key: 'contour', label: 'contour', color: '#7d7f86' },
  { key: 'floor', label: 'bend floor', color: '#9a9ca3', mark: 'dash' as const },
  { key: 'authored', label: 'authored', color: '#2aa87a', mark: 'dot' as const },
  { key: 'replaced', label: 'replaced', color: 'rgba(255,107,96,.28)', mark: 'band' as const },
];

const swatches = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('li > [aria-hidden]')];

describe('Legend', () => {
  it('renders one list item per entry', () => {
    render(<Legend entries={entries} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
  });

  it('shows every label as text', () => {
    render(<Legend entries={entries} />);
    for (const e of entries) expect(screen.getByText(e.label)).toBeInTheDocument();
  });

  it('marks each swatch with its shape, defaulting to a line', () => {
    const { container } = render(<Legend entries={entries} />);
    expect(swatches(container).map((s) => s.dataset.mark)).toEqual(['line', 'dash', 'dot', 'band']);
  });

  it('hides swatches from assistive tech, leaving the label to carry meaning', () => {
    const { container } = render(<Legend entries={entries} />);
    expect(swatches(container)).toHaveLength(4);
    for (const s of swatches(container)) expect(s.getAttribute('aria-hidden')).toBe('true');
  });

  it('takes its color from the entry', () => {
    const { container } = render(<Legend entries={[{ key: 'contour', label: 'contour', color: '#7d7f86' }]} />);
    expect(swatches(container)[0].style.getPropertyValue('--legend-ink')).toBe('#7d7f86');
  });

  it('names its list role outright, since Safari drops it from a list without markers', () => {
    render(<Legend entries={entries} />);
    expect(screen.getByRole('list')).toHaveAttribute('role', 'list');
  });

  it('renders an empty list for no entries', () => {
    render(<Legend entries={[]} />);
    expect(screen.getByRole('list')).toBeInTheDocument();
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
  });

  it('accepts an extra class name', () => {
    render(<Legend entries={[]} className="is-mine" />);
    expect(screen.getByRole('list').className).toContain('is-mine');
  });
});

describe('Legend dot swatch', () => {
  it('pads the dot to the swatch column on its inline sides, so it lines up in either direction', () => {
    const dot = css.split(".swatch[data-mark='dot'] {")[1]?.split('}')[0] ?? '';
    expect(dot).toContain('margin-inline: 5px 4px;');
    expect(dot).not.toMatch(/margin(-left|-right)?:/);
  });

  it('takes the same 15px column as every other swatch', () => {
    const dot = css.split(".swatch[data-mark='dot'] {")[1]?.split('}')[0] ?? '';
    const px = (prop: string) => (dot.match(new RegExp(`\\b${prop}:([^;]*);`))?.[1].match(/\d+(?=px)/g) ?? ['NaN']).map(Number);
    expect([...px('margin-inline'), ...px('width')].reduce((a, b) => a + b, 0)).toBe(15);
    expect(css).toMatch(/\.swatch \{[^}]*width: 15px;/);
  });
});
