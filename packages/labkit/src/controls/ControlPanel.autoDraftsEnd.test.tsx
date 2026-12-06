import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { AUTO } from '../config/auto';
import { f } from '../config/builder';
import { withConfigValueAt } from '../config/path';
import { resolveConfigSchema } from '../config/resolve';
import { ControlPanel } from './ControlPanel';

const pinned = (name: string) =>
  screen.getByRole('button', { name: `Pin ${name}` }).getAttribute('aria-pressed') === 'true';

/** A panel keeping its own auto set over a config its drafts and writes both change. */
function Drafting({
  schema,
  start,
  drafts,
}: {
  schema: ReturnType<typeof f.schema>;
  start: Record<string, unknown>;
  drafts: (path: string, value: unknown) => void;
}) {
  const [config, set] = useState(start);
  const write = (path: string, value: unknown) =>
    set((prev) => withConfigValueAt(prev, path, value));
  return (
    <ControlPanel
      schema={resolveConfigSchema(schema, [])}
      config={config}
      setConfig={write}
      draftConfig={(path, value) => {
        drafts(path, value);
        write(path, value);
      }}
    />
  );
}

const edit = (name: string, value: string) => {
  const input = screen.getByRole('spinbutton', { name });
  input.focus();
  fireEvent.change(input, { target: { value } });
  return input;
};

describe('<ControlPanel> ending the drafts of a row it keeps auto itself', () => {
  it("ends a leaf's draft when its group is written", () => {
    const schema = f.schema({
      g: f
        .group({
          a: f
            .number(1)
            .auto(() => 10)
            .initial(AUTO)
            .label('A'),
        })
        .label('G')
        .resettable(),
    });
    const drafts = vi.fn();
    render(<Drafting schema={schema} start={{ g: { a: 3 } }} drafts={drafts} />);
    edit('A', '7');
    fireEvent.click(screen.getByRole('button', { name: 'Reset G' }));
    expect(pinned('A')).toBe(false);
    fireEvent.keyDown(edit('A', '8'), { key: 'Escape' });
    expect(drafts.mock.calls.at(-1)).toEqual(['g.a', 7]);
    expect(pinned('A')).toBe(false);
  });

  it('ends every draft when the schema holds other leaves', () => {
    const first = f.schema({
      a: f
        .number(1)
        .auto(() => 10)
        .initial(AUTO)
        .label('A'),
    });
    const second = f.schema({
      a: f.number(1).auto().label('A'),
      b: f.number(2).label('B'),
    });
    const drafts = vi.fn();
    const { rerender } = render(<Drafting schema={first} start={{ a: 3 }} drafts={drafts} />);
    edit('A', '7');
    rerender(<Drafting schema={second} start={{ a: 3 }} drafts={drafts} />);
    fireEvent.keyDown(edit('A', '9'), { key: 'Escape' });
    expect(drafts.mock.calls).not.toContainEqual(['a', 3]);
    expect(pinned('A')).toBe(true);
  });
});
