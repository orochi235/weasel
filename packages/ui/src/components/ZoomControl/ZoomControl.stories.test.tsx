import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';

// The story writes its zoom back through `useArgs`; a host component stands in for forge's controls.
let updateArgs: (patch: Record<string, unknown>) => void = () => {};
vi.mock('@weasel-js/forge/preview-api', () => ({ useArgs: () => [{}, (patch: Record<string, unknown>) => updateArgs(patch)] }));

const { default: meta, Default } = await import('./ZoomControl.stories');

describe('ZoomControl stories', () => {
  it('follows a zoom arg a control changes', () => {
    let setArgs: (patch: Record<string, unknown>) => void = () => {};
    function Host() {
      const [args, set] = useState({ ...meta.args, ...Default.args });
      setArgs = (patch) => set((was) => ({ ...was, ...patch }));
      updateArgs = setArgs;
      return <>{Default.render!(args as never, {} as never)}</>;
    }
    render(<Host />);
    act(() => { setArgs({ zoom: 2 }); });
    expect(screen.getByRole('textbox')).toHaveValue('200%');
  });
});
