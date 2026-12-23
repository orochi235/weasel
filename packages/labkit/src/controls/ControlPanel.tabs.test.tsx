import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { describe, expect, it, vi } from 'vitest';
import { f } from '../config/builder';
import { resolveConfigSchema } from '../config/resolve';
import { ControlPanel } from './ControlPanel';

describe('<ControlPanel> a strip of tabs', () => {
  const schema = resolveConfigSchema(
    f.schema({
      solo: f.boolean(false).label('Solo'),
      a: f
        .group({ x: f.boolean(true).label('X') })
        .label('A')
        .as('tab')
        .showIf({ path: 'solo', is: false }),
      b: f
        .group({ y: f.boolean(true).label('Y') })
        .label('B')
        .as('tab'),
      c: f
        .group({ z: f.boolean(true).label('Z') })
        .label('C')
        .as('tab'),
    }),
    [],
  );

  it('keeps the picked tab open when a tab ahead of it hides', async () => {
    const draw = (solo: boolean) => (
      <ControlPanel schema={schema} config={{ solo }} setConfig={vi.fn()} />
    );
    const { rerender } = renderWithIcons(draw(false));
    await userEvent.click(screen.getByRole('tab', { name: 'C' }));
    expect(screen.getByLabelText('Z')).toBeInTheDocument();
    rerender(draw(true));
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['B', 'C']);
    expect(screen.getByLabelText('Z')).toBeInTheDocument();
  });

  const hiddenRow = resolveConfigSchema(
    f.schema({
      solo: f.boolean(false).label('Solo'),
      apart: f.boolean(false).label('Apart'),
      a: f
        .group({ x: f.boolean(true).label('X') })
        .label('A')
        .as('tab')
        .showIf({ path: 'solo', is: false }),
      row: f.boolean(true).label('Row').showIf({ path: 'apart', is: true }),
      b: f
        .group({ y: f.boolean(true).label('Y') })
        .label('B')
        .as('tab'),
      c: f
        .group({ z: f.boolean(true).label('Z') })
        .label('C')
        .as('tab'),
    }),
    [],
  );

  it('keeps the picked tab open when a tab before a hidden row hides', async () => {
    const draw = (solo: boolean) => (
      <ControlPanel schema={hiddenRow} config={{ solo, apart: false }} setConfig={vi.fn()} />
    );
    const { rerender } = renderWithIcons(draw(false));
    await userEvent.click(screen.getByRole('tab', { name: 'C' }));
    rerender(draw(true));
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['B', 'C']);
    expect(screen.getByLabelText('Z')).toBeInTheDocument();
  });

  it('draws two strips around a row between the tabs', () => {
    renderWithIcons(
      <ControlPanel
        schema={hiddenRow}
        config={{ solo: false, apart: true }}
        setConfig={vi.fn()}
      />,
    );
    expect(screen.getAllByRole('tablist')).toHaveLength(2);
  });
});
