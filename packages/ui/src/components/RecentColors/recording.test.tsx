import { describe, it, expect, vi } from 'vitest';
import type { ReactNode } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import type { GradientPaint } from '@weasel-js/paint';
import { ColorField } from '../ColorField';
import { FillStrokeSwatch } from '../FillStrokeSwatch';
import { GradientEditor } from '../GradientEditor';
import { PaintInput } from '../PaintInput';
import { SwatchGrid } from '../SwatchGrid';
import { createRecentColorsStore } from './recentColors';
import { RecentColorsProvider, useRecentColorsStore } from './RecentColorsProvider';
import { renderWithIcons } from '../../testing/withIcons';

function setup(ui: ReactNode) {
  const store = createRecentColorsStore({ storage: null });
  renderWithIcons(<RecentColorsProvider store={store}>{ui}</RecentColorsProvider>);
  return store;
}

function pick(label: string, value: string): void {
  const input = screen.getByLabelText(label);
  fireEvent.input(input, { target: { value } });
  fireEvent.blur(input);
}

/** Opens a FillStrokeSwatch chip's paint editor and picks in its solid body. */
function pickInSwatch(slot: string, value: string): void {
  fireEvent.click(screen.getByRole('button', { name: slot }));
  const input = screen.getByRole('dialog', { name: `${slot} editor` }).querySelector('input[type="color"]')!;
  fireEvent.input(input, { target: { value } });
  fireEvent.blur(input);
}

const LINEAR: GradientPaint = {
  kind: 'linear-gradient',
  from: { x: 0, y: 0 },
  to: { x: 100, y: 0 },
  stops: [
    { offset: 0, color: '#ff0000ff' },
    { offset: 1, color: '#0000ffff' },
  ],
  units: 'local',
};

describe('recent-color recording', () => {
  it('records a ColorField commit, not its live input', () => {
    const store = setup(<ColorField value="#112233ff" alpha onChange={() => {}} aria-label="Fill" />);
    fireEvent.input(screen.getByLabelText('Fill'), { target: { value: '#445566' } });
    expect(store.get()).toEqual([]);
    fireEvent.blur(screen.getByLabelText('Fill'));
    expect(store.get()).toEqual(['#445566ff']);
  });

  it('commits outside a provider, where there is nowhere to record', () => {
    const onChange = vi.fn();
    renderWithIcons(<ColorField value="#112233ff" alpha onChange={onChange} aria-label="Fill" />);
    pick('Fill', '#445566');
    expect(onChange).toHaveBeenCalledWith('#445566ff');
  });

  it('records a gradient stop recolor', () => {
    const store = setup(<GradientEditor value={LINEAR} onChange={() => {}} />);
    pick('Stop 1', '#00ff00');
    expect(store.get()).toEqual(['#00ff00ff']);
  });

  it("records PaintInput's solid body", () => {
    const store = setup(<PaintInput value={{ color: '#112233ff' }} onChange={() => {}} aria-label="Fill" />);
    pick('Fill', '#abcdef');
    expect(store.get()).toEqual(['#abcdefff']);
  });

  it("records the opacity of the solid a PaintInput consumer says it applied", () => {
    const store = setup(<PaintInput value={{ color: '#112233ff' }} onChange={() => ({ color: '#ff0000', opacity: 0.5 })} aria-label="Fill" />);
    pick('Fill', '#abcdef');
    expect(store.get()).toEqual(['#ff000080']);
  });

  it('records a swatch applied from a SwatchGrid, on either target', () => {
    const store = setup(
      <SwatchGrid
        options={[{ value: null, label: 'None' }, { value: '#ff0000ff', label: 'Red' }, { value: '#00ff00ff', label: 'Green' }]}
        onSelect={() => {}}
        onAltSelect={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Red' }));
    fireEvent.click(screen.getByRole('button', { name: 'Green' }), { shiftKey: true });
    fireEvent.click(screen.getByRole('button', { name: 'None' }));
    expect(store.get()).toEqual(['#00ff00ff', '#ff0000ff']);
  });

  it('records a FillStrokeSwatch pick', () => {
    const store = setup(
      <FillStrokeSwatch fill={{ color: '#ffffffff' }} stroke={{ color: '#000000ff' }} target="fill" onTargetChange={() => {}} onChange={() => {}} />,
    );
    pickInSwatch('Stroke', '#123456');
    expect(store.get()).toEqual(['#123456ff']);
  });

  it('records the color of the paint a FillStrokeSwatch consumer says it applied', () => {
    const store = setup(
      <FillStrokeSwatch
        fill={{ color: '#ffffffff' }}
        stroke={{ color: '#00000080' }}
        target="fill"
        onTargetChange={() => {}}
        onChange={(_slot, paint) => (paint && 'color' in paint ? { color: `${paint.color.slice(0, 7)}80` } : paint)}
      />,
    );
    pickInSwatch('Stroke', '#123456');
    expect(store.get()).toEqual(['#12345680']);
  });

  it('falls back to a default store when its store is taken away after mount', () => {
    function Shown() {
      return <span data-testid="has-store">{String(useRecentColorsStore() !== null)}</span>;
    }
    const store = createRecentColorsStore({ storage: null });
    const { rerender } = render(<RecentColorsProvider store={store}><Shown /></RecentColorsProvider>);
    rerender(<RecentColorsProvider><Shown /></RecentColorsProvider>);
    expect(screen.getByTestId('has-store').textContent).toBe('true');
  });
});
