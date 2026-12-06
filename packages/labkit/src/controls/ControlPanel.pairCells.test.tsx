import { fireEvent, screen } from '@testing-library/react';
import type { PrefLeaf } from '@weasel-js/prefs';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { describe, expect, it, vi } from 'vitest';
import { f } from '../config/builder';
import { resolveConfigSchema } from '../config/resolve';
import { ControlPanel } from './ControlPanel';

describe('<ControlPanel> a paired row’s cells', () => {
  it('offers a reset for a changed setting, as its own row does', () => {
    const schema = resolveConfigSchema(
      f.schema({
        x: f.number(10).label('X').pair({ with: 'y', label: 'Offset' }),
        y: f.number(20).label('Y'),
      }),
      [],
    );
    const setConfig = vi.fn();
    renderWithIcons(
      <ControlPanel schema={schema} config={{ x: 4, y: 20 }} setConfig={setConfig} />,
    );
    expect(screen.queryByRole('button', { name: 'Reset Y' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Reset X' }));
    expect(setConfig).toHaveBeenCalledWith('x', 10);
  });

  it('encodes a pinned leaf against the stored siblings, as its own row does', () => {
    const linked = {
      kind: 'boolean',
      name: 'Linked',
      description: '',
      default: false,
      pair: { with: 'lock', label: 'Both' },
      encoding: {
        read: (_v: unknown, siblings?: Record<string, unknown>) => siblings?.lock === 'on',
        write: (on: boolean, siblings?: Record<string, unknown>) =>
          `${on}:${String(siblings?.lock)}`,
      },
    } as unknown as PrefLeaf;
    const lock = {
      kind: 'string',
      name: 'Lock',
      description: '',
      default: 'off',
      auto: { on: true, value: 'on' },
    } as unknown as PrefLeaf;
    const schema = resolveConfigSchema(f.prefs({ name: '', members: { linked, lock } }), []);
    const setConfig = vi.fn();
    renderWithIcons(
      <ControlPanel schema={schema} config={{ linked: 'x', lock: 'off' }} setConfig={setConfig} />,
    );
    expect(screen.getByText('Both')).toBeTruthy();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Linked' }));
    expect(setConfig).toHaveBeenCalledWith('linked', 'true:off');
  });
});
