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

  it('draws the reset of a disabled cell disabled, beside an enabled one', () => {
    const schema = resolveConfigSchema(
      f.schema({
        on: f.boolean(false).label('On'),
        x: f
          .number(10)
          .label('X')
          .pair({ with: 'y', label: 'Offset' })
          .enableIf({ path: 'on', is: true }),
        y: f.number(20).label('Y'),
      }),
      [],
    );
    const setConfig = vi.fn();
    renderWithIcons(
      <ControlPanel schema={schema} config={{ on: false, x: 4, y: 5 }} setConfig={setConfig} />,
    );
    const reset = (name: string) => screen.getByRole('button', { name: `Reset ${name}` });
    expect(reset('X')).toHaveAttribute('aria-disabled', 'true');
    expect(reset('Y')).not.toHaveAttribute('aria-disabled');
  });

  it('keeps the own row of a setting that can go auto, which has the toggle', () => {
    const schema = resolveConfigSchema(
      f.schema({
        x: f
          .number(10)
          .label('X')
          .auto(() => 3)
          .pair({ with: 'y', label: 'Offset' }),
        y: f.number(20).label('Y'),
      }),
      [],
    );
    renderWithIcons(<ControlPanel schema={schema} config={{ x: 4, y: 20 }} setConfig={vi.fn()} />);
    expect(screen.queryByText('Offset')).toBeNull();
    expect(screen.getByRole('button', { name: 'Pin X' })).toBeInTheDocument();
  });

  it('encodes a pinned leaf against the stored siblings, as its own row does', () => {
    const linked = {
      kind: 'boolean',
      name: 'Linked',
      description: '',
      default: false,
      pair: { with: 'plain', label: 'Both' },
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
    const plain = { kind: 'boolean', name: 'Plain', description: '', default: false } as PrefLeaf;
    const schema = resolveConfigSchema(f.prefs({ name: '', members: { linked, plain, lock } }), []);
    const setConfig = vi.fn();
    renderWithIcons(
      <ControlPanel schema={schema} config={{ linked: 'x', lock: 'off' }} setConfig={setConfig} />,
    );
    expect(screen.getByText('Both')).toBeTruthy();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Linked' }));
    expect(setConfig).toHaveBeenCalledWith('linked', 'true:off');
  });
});
