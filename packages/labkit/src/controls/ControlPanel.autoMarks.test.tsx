import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { f } from '../config/builder';
import { resolveConfigSchema } from '../config/resolve';
import { ControlPanel } from './ControlPanel';

describe('<ControlPanel> given an auto set', () => {
  it('ignores a mark on a leaf that never opted into auto', () => {
    const schema = f.schema({ a: f.number(3).range(0, 9).label('A') });
    render(
      <ControlPanel
        schema={resolveConfigSchema(schema, [])}
        config={{ a: 7 }}
        setConfig={() => {}}
        auto={new Set(['a'])}
      />,
    );
    expect((screen.getByRole('spinbutton', { name: 'A' }) as HTMLInputElement).value).toBe('7');
    expect(screen.queryByText(/auto/i)).toBeNull();
  });
});
