import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { Disabled, ReadOnly } from '../Disabled';
import { seedPattern } from '../PatternPicker/PatternPicker';
import { renderWithIcons } from '../../testing/withIcons';
import { PaintInput } from './PaintInput';

const READ = { src: 'data:image/png;base64,AAAA', width: 400, height: 200 };
const pending: ((read: typeof READ) => void)[] = [];
vi.mock('../PatternPicker/readImageFile', async (actual) => ({
  ...(await actual<object>()),
  readImageFile: () => new Promise((resolve) => { pending.push(resolve); }),
}));

afterEach(() => {
  cleanup();
  pending.length = 0;
});

describe('PaintInput — an image upload', () => {
  it('commits nothing once the input is pointed at another subject', async () => {
    const onChange = vi.fn();
    const hatch = seedPattern('hatch', '#123456');
    const { rerender } = renderWithIcons(<PaintInput subject={7} value={hatch} onChange={onChange} />);
    const file = new File(['x'], 'tile.png', { type: 'image/png' });
    fireEvent.change(screen.getByTestId('pattern-image-file'), { target: { files: [file] } });
    rerender(<PaintInput subject="7" value={seedPattern('dots', '#654321')} onChange={onChange} />);
    pending[0]?.(READ);
    await new Promise((r) => setTimeout(r, 0));
    expect(pending).toHaveLength(1);
    expect(onChange).not.toHaveBeenCalled();
  });
});

it.each(['disabled', 'readOnly', 'no image'] as const)(
  'cancels an upload interrupted by %j, even if it comes back',
  async (interruption) => {
    const onChange = vi.fn();
    const value = seedPattern('hatch', '#123456');
    const view = (interrupted: boolean) => (
      <Disabled when={interrupted && interruption === 'disabled'}>
        <ReadOnly when={interrupted && interruption === 'readOnly'}>
          <PaintInput value={value} onChange={onChange} kinds={interrupted && interruption === 'no image' ? ['hatch', 'dots'] : undefined} />
        </ReadOnly>
      </Disabled>
    );
    const { rerender } = renderWithIcons(view(false));
    const file = new File(['x'], 'tile.png', { type: 'image/png' });
    fireEvent.change(screen.getByTestId('pattern-image-file'), { target: { files: [file] } });
    rerender(view(true));
    rerender(view(false));
    expect(pending).toHaveLength(1);
    pending[0]?.(READ);
    await Promise.resolve();
    expect(onChange).not.toHaveBeenCalled();
  },
);
