import { expect, it, vi } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import { createRecentColorsStore } from '../RecentColors';
import { describeHold } from '../Disabled/testing/holdCases.fixtures';
import { SwatchStrip } from './SwatchStrip';
import type { SwatchPalette } from './palettes';

const WARM: SwatchPalette = { id: 'warm', name: 'Warm', colors: [{ value: '#ff0000ff', label: 'Red' }, { value: '#ff8800ff', label: 'Orange' }] };
const COOL: SwatchPalette = { id: 'cool', name: 'Cool', colors: [{ value: '#0000ffff', label: 'Blue' }] };

// Both rows: the recent one, which an apply records into, and the palette's.
describeHold('SwatchStrip', (mount, own) => {
  const store = createRecentColorsStore({ storage: null });
  store.record('#00ff00ff');
  const onSelect = vi.fn();
  const onAltSelect = vi.fn();
  mount(<SwatchStrip store={store} palettes={[WARM]} onSelect={onSelect} onAltSelect={onAltSelect} {...own} />);
  return {
    targets: () => screen.getAllByRole('button'),
    paths: {
      'palette click': () => fireEvent.click(screen.getByRole('button', { name: 'Orange' })),
      'palette context menu': () => fireEvent.contextMenu(screen.getByRole('button', { name: 'Orange' })),
      'recent click': () => fireEvent.click(screen.getByRole('button', { name: '#00ff00' })),
      'recent context menu': () => fireEvent.contextMenu(screen.getByRole('button', { name: '#00ff00' })),
    },
    changed: () => onSelect.mock.calls.length + onAltSelect.mock.calls.length > 0 || store.get()[0] !== '#00ff00ff',
  };
}, { readonlyRole: false });

it('holds its palette picker and marks its root', () => {
  render(<SwatchStrip palettes={[WARM, COOL]} onSelect={() => {}} disabled aria-label="Swatches" />);
  expect(screen.getByRole('group', { name: 'Swatches' })).toHaveAttribute('data-held', 'disabled');
  expect(screen.getByRole('button', { name: /Palette/ })).toBeDisabled();
});
