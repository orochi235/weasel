import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { f } from '../config/builder';
import { resolveConfigSchema } from '../config/resolve';
import { ControlPanel } from './ControlPanel';

const schema = resolveConfigSchema(
  f.schema({
    live: f.boolean(true).label('Live'),
    glow: f
      .group({
        on: f.boolean(false).label('Enabled').heading().enableIf({ path: 'live', is: true }),
        size: f.number(4).label('Size'),
      })
      .label('Glow')
      .resettable(),
  }),
  [],
);

function mount(live: boolean, on: boolean) {
  const setConfig = vi.fn();
  renderWithIcons(
    <ControlPanel schema={schema} config={{ live, glow: { on, size: 4 } }} setConfig={setConfig} />,
  );
  return setConfig;
}

describe('<ControlPanel> the reset of a control in a heading', () => {
  it("resets that setting, beside its group's own reset", () => {
    const setConfig = mount(true, true);
    expect(screen.getByRole('button', { name: 'Reset Glow' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reset Enabled' }));
    expect(setConfig.mock.calls).toEqual([['glow.on', false]]);
  });

  it('is not drawn at the default', () => {
    mount(true, false);
    expect(screen.queryByRole('button', { name: 'Reset Enabled' })).toBeNull();
  });

  it('is drawn disabled while the setting is', () => {
    mount(false, true);
    expect(screen.getByRole('button', { name: 'Reset Enabled' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });
});

describe("<ControlPanel> a group's reset that goes disabled holding focus", () => {
  const plain = resolveConfigSchema(
    f.schema({
      ahead: f.number(1).label('Ahead'),
      edge: f
        .group({ width: f.number(4).label('Width') })
        .label('Edge')
        .resettable(),
    }),
    [],
  );

  function Owned({ of, start }: { of: typeof schema; start: Record<string, unknown> }) {
    const [config, setConfig] = useState(start);
    return (
      <ControlPanel
        schema={of}
        config={config}
        setConfig={(path: string, value: unknown) => setConfig((c) => ({ ...c, [path]: value }))}
      />
    );
  }

  it.each([
    ['Glow', 'checkbox', 'Glow', schema, { live: true, glow: { on: false, size: 9 } }],
    ['Edge', 'spinbutton', 'Width', plain, { ahead: 1, edge: { width: 9 } }],
  ] as const)('leaves focus in %s, on its %s', async (group, role, name, of, start) => {
    renderWithIcons(<Owned of={of} start={start} />);
    const reset = screen.getByRole('button', { name: `Reset ${group}` });
    act(() => reset.focus());
    fireEvent.keyDown(reset, { key: 'Enter' });
    expect(reset).toHaveAttribute('aria-disabled', 'true');
    await waitFor(() => expect(screen.getByRole(role, { name })).toHaveFocus());
  });
});
