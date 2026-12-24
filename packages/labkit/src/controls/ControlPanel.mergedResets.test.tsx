import { fireEvent, screen } from '@testing-library/react';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { describe, expect, it, vi } from 'vitest';
import { f } from '../config/builder';
import { resolveConfigSchema } from '../config/resolve';
import { ControlPanel } from './ControlPanel';

const grid = (label: string) =>
  f
    .group({ size: f.number(8).label('Size'), gap: f.number(2).label('Gap') })
    .label(label)
    .as('fragment')
    .resettable();

function mount(schema: ReturnType<typeof f.schema>, config: object, title?: string) {
  const setConfig = vi.fn();
  renderWithIcons(
    <ControlPanel
      schema={resolveConfigSchema(schema, [])}
      config={config as Record<string, unknown>}
      setConfig={setConfig}
      title={title}
    />,
  );
  return setConfig;
}

const edited = { size: 3, gap: 2 };

describe('<ControlPanel> the reset of a group with no heading of its own', () => {
  it('sits in the heading of the section it merges into, whatever it is named', () => {
    const setConfig = mount(f.schema({ grid: grid('Grid').section('View') }), { grid: edited });
    fireEvent.click(screen.getByRole('button', { name: 'Reset Grid' }));
    expect(setConfig.mock.calls).toEqual([['grid', { size: 8, gap: 2 }]]);
  });

  it('sits in the heading of the group around it, named `all` where it has no name', () => {
    const setConfig = mount(f.schema({ look: f.group({ grid: grid('') }).label('Look') }), {
      look: { grid: edited },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Reset all' }));
    expect(setConfig.mock.calls).toEqual([['look.grid', { size: 8, gap: 2 }]]);
  });

  it("sits in the panel's title row at the root", () => {
    const setConfig = mount(f.schema({ grid: grid('Grid') }), { grid: edited }, 'Layout');
    fireEvent.click(screen.getByRole('button', { name: 'Reset Grid' }));
    expect(setConfig.mock.calls).toEqual([['grid', { size: 8, gap: 2 }]]);
  });
});
