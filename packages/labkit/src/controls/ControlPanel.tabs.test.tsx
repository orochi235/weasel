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
});
