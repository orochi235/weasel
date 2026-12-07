import { useState, type ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { renderWithIcons } from '../../testing/withIcons';
import { Full } from './Transport.stories';

// A host component stands in for forge's controls.
let setArgs: (patch: Record<string, unknown>) => void = () => {};
function Host(): ReactElement {
  const [args, set] = useState<Record<string, unknown>>({ ...Full.args });
  setArgs = (patch) => set((was) => ({ ...was, ...patch }));
  return <>{Full.render?.(args as never, {} as never)}</>;
}

describe('Transport stories', () => {
  it('follows args a control changes, and keeps its own edits', () => {
    renderWithIcons(<Host />);
    act(() => { setArgs({ playing: true, playhead: 6000 }); });
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
    expect(screen.getByTestId('timeline-time').textContent).toBe('6.00s / 12.00s');
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();
  });
});
