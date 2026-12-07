import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { renderWithIcons } from '../../testing/withIcons';

// The story writes its state back through `useArgs`; a host component stands in for forge's controls.
let updateArgs: (patch: Record<string, unknown>) => void = () => {};
vi.mock('@weasel-js/forge/preview-api', () => ({ useArgs: () => [{}, (patch: Record<string, unknown>) => updateArgs(patch)] }));

const { Full } = await import('./Transport.stories');

describe('Transport stories', () => {
  it('follows args a control changes, and writes its own edits back to them', () => {
    let setArgs: (patch: Record<string, unknown>) => void = () => {};
    function Host() {
      const [args, set] = useState({ ...Full.args });
      setArgs = (patch) => set((was) => ({ ...was, ...patch }));
      updateArgs = setArgs;
      return <>{Full.render!(args as never, {} as never)}</>;
    }
    renderWithIcons(<Host />);
    act(() => { setArgs({ playing: true, playhead: 6000 }); });
    expect(screen.getByRole('button', { name: 'Pause' })).toBeTruthy();
    expect(screen.getByTestId('timeline-time').textContent).toBe('6.00s / 12.00s');
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();
  });
});
