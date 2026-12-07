import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AUTO } from '../config/auto';
import { f } from '../config/builder';
import { resolveConfigSchema } from '../config/resolve';
import { ControlPanel } from './ControlPanel';

describe('<ControlPanel> conditions reading an auto setting', () => {
  it('read the value in effect, not the one pinned under it', () => {
    const schema = f.schema({
      mode: f
        .enum('manual', ['manual', 'automatic'])
        .label('Mode')
        .auto(() => 'automatic')
        .initial(AUTO),
      rate: f
        .number(1)
        .label('Rate')
        .showIf((c) => c.mode === 'automatic'),
      gain: f
        .number(1)
        .label('Gain')
        .enableIf((c) => c.mode === 'automatic'),
    });
    render(
      <ControlPanel
        schema={resolveConfigSchema(schema, [])}
        config={{ mode: 'manual', rate: 1, gain: 1 }}
        setConfig={() => {}}
      />,
    );
    expect(screen.getByRole('spinbutton', { name: 'Rate' })).toBeTruthy();
    expect(screen.getByRole('spinbutton', { name: 'Gain' })).not.toBeDisabled();
  });
});
