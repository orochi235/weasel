import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AUTO } from '../config/auto';
import { f } from '../config/builder';
import { resolveConfigSchema } from '../config/resolve';
import { ControlPanel } from './ControlPanel';

const pinned = (name: string) =>
  screen.getByRole('button', { name: `Pin ${name}` }).getAttribute('aria-pressed') === 'true';

const draw = (schema: ReturnType<typeof f.schema>) => (
  <ControlPanel schema={resolveConfigSchema(schema, [])} config={{}} setConfig={() => {}} />
);

describe('<ControlPanel> keeping its own auto set across schemas', () => {
  it('keeps its pins when a schema lists the same leaves in another order', () => {
    const a = () => f.number(1).range(0, 9).initial(AUTO).label('A');
    const b = () => f.number(2).range(0, 9).initial(AUTO).label('B');
    const { rerender } = render(draw(f.schema({ a: a(), b: b() })));
    fireEvent.click(screen.getByRole('button', { name: 'Pin A' }));
    rerender(draw(f.schema({ b: b(), a: a() })));
    expect([pinned('A'), pinned('B')]).toEqual([true, false]);
  });
});
