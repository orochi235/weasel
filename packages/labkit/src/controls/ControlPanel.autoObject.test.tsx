import { fireEvent, screen } from '@testing-library/react';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { AUTO } from '../config/auto';
import { applyConfigWrite } from '../config/configWrite';
import { f } from '../config/builder';
import { withConfigValueAt } from '../config/path';
import { resolveConfigSchema } from '../config/resolve';
import { ControlPanel } from './ControlPanel';

const schema = resolveConfigSchema(
  f.schema({
    at: f
      .object({ x: f.number(1), y: f.number(2) })
      .label('At')
      .auto(() => ({ x: 8, y: 9 }))
      .initial(AUTO),
  }),
  [],
);
const start = { at: { x: 1, y: 2 } } as Record<string, unknown>;

function OwnSet() {
  const [config, set] = useState(start);
  return (
    <ControlPanel
      schema={schema}
      config={config}
      setConfig={(path, value) => set((prev) => withConfigValueAt(prev, path, value))}
    />
  );
}

function GivenSet() {
  const [state, set] = useState({ config: start, autoPaths: ['at'] as readonly string[] });
  return (
    <ControlPanel
      schema={schema}
      config={state.config}
      auto={new Set(state.autoPaths)}
      setConfig={(path, value) =>
        set((prev) => applyConfigWrite(schema, prev.config, prev.autoPaths, path, value))
      }
    />
  );
}

const pin = () => screen.getByRole('button', { name: 'Pin At' });

describe.each([
  ['the panel keeps', OwnSet],
  ['its owner keeps', GivenSet],
])('<ControlPanel> an object setting that starts auto, in an auto set %s', (_, Panel) => {
  it('goes back to auto from its reset, and from its label', () => {
    renderWithIcons(<Panel />);
    fireEvent.click(pin());
    expect(pin()).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Reset At' }));
    expect(pin()).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(pin());
    fireEvent.click(pin());
    expect(pin()).toHaveAttribute('aria-pressed', 'false');
  });
});
