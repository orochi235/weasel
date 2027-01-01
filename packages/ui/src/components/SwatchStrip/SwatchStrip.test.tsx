import { describe, it, expect, vi } from 'vitest';
import { act, cleanup, render, screen, fireEvent, within } from '@testing-library/react';
import type { ReactElement } from 'react';
import { createRecentColorsStore, RecentColorsProvider } from '../RecentColors';
import { SwatchStrip, describeColor } from './SwatchStrip';
import type { SwatchPalette } from './palettes';

const WARM: SwatchPalette = {
  id: 'warm',
  name: 'Warm',
  colors: [{ value: '#ff0000ff', label: 'Red' }, { value: '#ff8800ff', label: 'Orange' }],
};
const COOL: SwatchPalette = {
  id: 'cool',
  name: 'Cool',
  colors: [{ value: '#0000ffff', label: 'Blue' }, { value: '#00ffffff', label: 'Cyan' }],
};

function cleanupAndRender(ui: ReactElement) {
  cleanup();
  render(ui);
}

function recents() {
  return screen.getByRole('group', { name: 'Recent colors' });
}

describe('describeColor', () => {
  it('says the hex, and the opacity when it is not opaque', () => {
    expect(describeColor('#ff0000ff')).toBe('#ff0000');
    expect(describeColor('#ff000080')).toBe('#ff0000, 50% opacity');
    expect(describeColor('rebeccapurple')).toBe('rebeccapurple');
  });

  it('rounds a nearly opaque color short of 100% and a nearly clear one past 0%', () => {
    expect(describeColor('#ee6c4dfe')).toBe('#ee6c4d, 99% opacity');
    expect(describeColor('#ee6c4d01')).toBe('#ee6c4d, 1% opacity');
    expect(describeColor('#ee6c4d00')).toBe('#ee6c4d, 0% opacity');
  });
});

describe('SwatchStrip', () => {
  it('shows the recents most recent first, each named by its color', () => {
    const store = createRecentColorsStore({ storage: null });
    store.record(['#00ff00ff', '#ff000080']);
    render(<SwatchStrip store={store} palettes={[WARM]} onSelect={() => {}} />);
    const names = within(recents()).getAllByRole('button').map((b) => b.getAttribute('aria-label'));
    expect(names).toEqual(['#00ff00', '#ff0000, 50% opacity']);
  });

  it('says so when there are no recents yet', () => {
    render(<SwatchStrip store={createRecentColorsStore({ storage: null })} palettes={[WARM]} onSelect={() => {}} />);
    expect(screen.getByText('No recent colors')).toBeInTheDocument();
  });

  it('hands back the color of a palette swatch keyed by id, and marks only the first swatch of the current color', () => {
    const onSelect = vi.fn();
    const TWINS: SwatchPalette = {
      id: 'twins',
      name: 'Twins',
      colors: [{ id: 'light', value: '#2a7ab0ff', label: 'Light', glyph: 'A', ink: '#ffffffff' }, { id: 'dark', value: '#2a7ab0ff', label: 'Dark' }],
    };
    render(<SwatchStrip palettes={[TWINS]} value="#2A7AB0" onSelect={onSelect} />);
    expect(screen.getByRole('button', { name: 'Light' })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('button', { name: 'Dark' })).not.toHaveAttribute('aria-current');
    fireEvent.click(screen.getByRole('button', { name: 'Dark' }));
    expect(onSelect).toHaveBeenCalledWith('#2a7ab0ff', TWINS.colors[1]);
  });

  it('leaves the recent row out with no store', () => {
    render(<SwatchStrip palettes={[WARM]} onSelect={() => {}} />);
    expect(screen.queryByRole('group', { name: 'Recent colors' })).toBeNull();
  });

  it('puts an applied preset at the head of the recents', () => {
    const store = createRecentColorsStore({ storage: null });
    store.record('#123456ff');
    const onSelect = vi.fn();
    render(<SwatchStrip store={store} palettes={[WARM]} onSelect={onSelect} />);
    fireEvent.click(screen.getByRole('button', { name: 'Orange' }));
    expect(onSelect).toHaveBeenCalledWith('#ff8800ff', WARM.colors[1]);
    const first = within(recents()).getAllByRole('button')[0];
    expect(first).toHaveAccessibleName('#ff8800');
  });

  it("reads the provider's store when given none", () => {
    const store = createRecentColorsStore({ storage: null });
    render(
      <RecentColorsProvider store={store}>
        <SwatchStrip palettes={[WARM]} onSelect={() => {}} />
      </RecentColorsProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Red' }));
    expect(within(recents()).getAllByRole('button')[0]).toHaveAccessibleName('#ff0000');
  });

  it('marks the current color in the recents whatever its spelling', () => {
    const store = createRecentColorsStore({ storage: null });
    store.record(['#00ff00ff', '#ff0000ff']);
    render(<SwatchStrip store={store} palettes={[WARM]} value="#FF0000" onSelect={() => {}} />);
    expect(within(recents()).getByRole('button', { name: '#ff0000' })).toHaveAttribute('aria-current', 'true');
  });

  it('switches palettes through the palette picker', () => {
    const onPaletteChange = vi.fn();
    render(<SwatchStrip palettes={[WARM, COOL]} onSelect={() => {}} onPaletteChange={onPaletteChange} />);
    expect(screen.getByRole('group', { name: 'Warm' })).toBeInTheDocument();
    act(() => { fireEvent.click(screen.getByRole('button', { name: /Palette/ })); });
    fireEvent.click(screen.getByRole('option', { name: 'Cool' }));
    expect(onPaletteChange).toHaveBeenCalledWith('cool');
    expect(screen.getByRole('group', { name: 'Cool' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Blue' })).toBeInTheDocument();
  });

  it.each([false, true])('keeps the initial palette after reordering, initially empty: %s', (empty) => {
    const onSelect = vi.fn();
    const onPaletteChange = vi.fn();
    const strip = (palettes: SwatchPalette[]) => (
      <SwatchStrip palettes={palettes} onSelect={onSelect} onPaletteChange={onPaletteChange} />
    );
    const { rerender } = render(strip(empty ? [] : [WARM, COOL]));
    if (empty) rerender(strip([WARM, COOL]));
    rerender(strip([COOL, WARM]));
    expect(screen.getByRole('group', { name: 'Warm' })).toBeInTheDocument();
    expect(onPaletteChange).not.toHaveBeenCalled();
  });

  it('shows one palette with no picker', () => {
    render(<SwatchStrip palettes={[WARM]} onSelect={() => {}} />);
    expect(screen.queryByRole('button', { name: /Palette/ })).toBeNull();
    expect(screen.getByRole('group', { name: 'Warm' })).toBeInTheDocument();
  });

  it('defaults to the built-in palettes', () => {
    render(<SwatchStrip onSelect={() => {}} />);
    expect(screen.getByRole('group', { name: 'Standard' })).toBeInTheDocument();
  });

  it('moves focus along the recents with the arrow keys', () => {
    const store = createRecentColorsStore({ storage: null });
    store.record(['#111111ff', '#222222ff', '#333333ff']);
    render(<SwatchStrip store={store} palettes={[WARM]} onSelect={() => {}} />);
    const [a, b] = within(recents()).getAllByRole('button');
    a.focus();
    fireEvent.keyDown(a, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(b);
  });

  it('marks the current color when it or the swatch is written as a name or a function', () => {
    const store = createRecentColorsStore({ storage: null });
    store.record(['rgb(255, 136, 0)']);
    render(<SwatchStrip store={store} value="Red" palettes={[WARM]} onSelect={() => {}} />);
    expect(screen.getByRole('button', { name: 'Red' })).toHaveAttribute('aria-current', 'true');
    cleanupAndRender(<SwatchStrip store={store} value="#ff8800" palettes={[WARM]} onSelect={() => {}} />);
    expect(within(recents()).getByRole('button')).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('button', { name: 'Orange' })).toHaveAttribute('aria-current', 'true');
  });

  it('marks the swatch of the exact current color over one only eight bits close to it', () => {
    const NEAR: SwatchPalette = {
      id: 'near', name: 'Near',
      colors: [{ value: '#ff0000ff', label: 'Red' }, { value: 'rgb(255 0 0 / 99.9%)', label: 'Nearly red' }],
    };
    render(<SwatchStrip palettes={[NEAR]} value="rgb(255 0 0 / 99.9%)" onSelect={() => {}} />);
    expect(screen.getByRole('button', { name: 'Nearly red' })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('button', { name: 'Red' })).not.toHaveAttribute('aria-current');
    cleanupAndRender(<SwatchStrip palettes={[NEAR]} value="rgb(255 0 0 / 99.95%)" onSelect={() => {}} />);
    expect(screen.getByRole('button', { name: 'Red' })).toHaveAttribute('aria-current', 'true');
  });

  it('marks a CSS keyword paint cannot read whatever its case', () => {
    const INK: SwatchPalette = { id: 'ink', name: 'Ink', colors: [{ value: 'currentColor', label: 'Text color' }, ...WARM.colors] };
    render(<SwatchStrip palettes={[INK]} value="currentcolor" onSelect={() => {}} />);
    expect(screen.getByRole('button', { name: 'Text color' })).toHaveAttribute('aria-current', 'true');
  });

  it('marks no swatch for a blank value, whatever blank a swatch holds', () => {
    const BLANK: SwatchPalette = { id: 'blank', name: 'Blank', colors: [{ value: '  ', label: 'Blank' }, ...WARM.colors] };
    render(<SwatchStrip palettes={[BLANK]} value="" onSelect={() => {}} />);
    expect(screen.queryByRole('button', { current: true })).toBeNull();
  });

  it('keeps its swatches mounted when its store becomes the provider\'s', () => {
    const own = createRecentColorsStore({ storage: null });
    own.record(['#111111ff']);
    const other = createRecentColorsStore({ storage: null });
    const view = (ctx: typeof own) => (
      <RecentColorsProvider store={ctx}>
        <SwatchStrip store={own} palettes={[WARM]} onSelect={() => {}} />
      </RecentColorsProvider>
    );
    const { rerender } = render(view(other));
    const red = screen.getByRole('button', { name: 'Red' });
    red.focus();
    rerender(view(own));
    expect(screen.getByRole('button', { name: 'Red' })).toBe(red);
    expect(document.activeElement).toBe(red);
  });

  it('keeps its palette swatches mounted when it is given a store', () => {
    const store = createRecentColorsStore({ storage: null });
    const { rerender } = render(<SwatchStrip palettes={[WARM]} onSelect={() => {}} />);
    const red = screen.getByRole('button', { name: 'Red' });
    red.focus();
    rerender(<SwatchStrip store={store} palettes={[WARM]} onSelect={() => {}} />);
    expect(screen.getByRole('button', { name: 'Red' })).toBe(red);
    expect(document.activeElement).toBe(red);
  });
});
