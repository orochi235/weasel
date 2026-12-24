import { useState, type ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import meta, { Default } from './ZoomControl.stories';

// A host component stands in for forge's controls.
let setArgs: (patch: Record<string, unknown>) => void = () => {};
function Host(): ReactElement {
  const [args, set] = useState<Record<string, unknown>>({ ...meta.args, ...Default.args });
  setArgs = (patch) => set((was) => ({ ...was, ...patch }));
  return <>{Default.render?.(args as never, {} as never)}</>;
}

describe('ZoomControl stories', () => {
  it('follows a zoom arg a control changes', () => {
    render(<Host />);
    act(() => { setArgs({ zoom: 2 }); });
    expect(screen.getByRole('spinbutton')).toHaveValue('200%');
  });
});
