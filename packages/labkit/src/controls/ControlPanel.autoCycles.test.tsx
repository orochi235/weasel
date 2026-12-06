import { render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { AUTO } from '../config/auto';
import { f } from '../config/builder';
import { withConfigValueAt } from '../config/path';
import { resolveConfigSchema } from '../config/resolve';
import { ControlPanel } from './ControlPanel';

function Panel({ schema, start }: { schema: ReturnType<typeof f.schema>; start: object }) {
  const [config, set] = useState(start as Record<string, unknown>);
  return (
    <ControlPanel
      schema={resolveConfigSchema(schema, [])}
      config={config}
      setConfig={(path, value) => set((prev) => withConfigValueAt(prev, path, value))}
    />
  );
}

describe('<ControlPanel> withholding what would close a resolver cycle', () => {
  it('offers no auto toggle on a leaf with no resolver whose absence closes a cycle', () => {
    const schema = f.schema({
      a: f
        .number(1)
        .label('A')
        .auto((c) => (c.b !== undefined ? c.b : c.c))
        .initial(AUTO),
      b: f.number(5).label('B').auto(),
      c: f
        .number(3)
        .label('C')
        .auto((c) => c.a)
        .initial(AUTO),
    });
    render(<Panel schema={schema} start={{ a: 1, b: 5, c: 3 }} />);
    expect(screen.queryByRole('button', { name: 'Pin B' })).toBeNull();
  });

});
