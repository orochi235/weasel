import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AUTO } from '../config/auto';
import { f } from '../config/builder';
import { resolveConfigSchema } from '../config/resolve';
import { ControlPanel } from './ControlPanel';

const pinned = (name: string) =>
  screen.getByRole('button', { name: `Pin ${name}` }).getAttribute('aria-pressed') === 'true';

describe('<ControlPanel> drafting a row it keeps auto itself', () => {
  it('pins and writes a draft back through the value the edit began from', () => {
    const schema = f.schema({
      a: f
        .number(1)
        .auto(() => 10)
        .initial(AUTO)
        .label('A'),
    });
    const draftConfig = vi.fn();
    render(
      <ControlPanel
        schema={resolveConfigSchema(schema, [])}
        config={{ a: 2 }}
        setConfig={() => {}}
        draftConfig={draftConfig}
      />,
    );
    const input = screen.getByRole('spinbutton', { name: 'A' });
    input.focus();
    fireEvent.change(input, { target: { value: '11' } });
    fireEvent.change(input, { target: { value: '10' } });
    expect(draftConfig.mock.calls.at(-1)).toEqual(['a', 10]);
    expect(pinned('A')).toBe(true);
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(draftConfig.mock.calls.at(-1)).toEqual(['a', 2]);
    expect(pinned('A')).toBe(false);
  });
});
