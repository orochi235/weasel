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

  it('puts back what a canceled draft of a pinned setting wrote over, unset included', () => {
    const schema = f.schema({
      gap: f.number(4).clearable().label('Gap'),
      size: f.number(1).label('Size'),
    });
    const drafts = vi.fn();
    render(<Drafting schema={schema} start={{ gap: undefined, size: 3 }} drafts={drafts} />);
    fireEvent.keyDown(edit('Gap', '7'), { key: 'Escape' });
    expect(drafts.mock.calls.at(-1)).toEqual(['gap', undefined]);
    expect(screen.getByRole('spinbutton', { name: 'Gap' })).toHaveValue('');
    fireEvent.keyDown(edit('Size', '7'), { key: 'Escape' });
    expect(drafts.mock.calls.at(-1)).toEqual(['size', 3]);
  });

  it('starts a new snapshot on a schema returned to after another', () => {
    const auto = () =>
      f
        .number(1)
        .auto(() => 10)
        .initial(AUTO)
        .label('A');
    const first = f.schema({ a: auto() });
    const second = f.schema({ a: auto(), b: f.number(2).label('B') });
    const drafts = vi.fn();
    const panel = (schema: ReturnType<typeof f.schema>) => (
      <Drafting schema={schema} start={{ a: 3 }} drafts={drafts} />
    );
    const { rerender } = render(panel(first));
    edit('A', '7');
    rerender(panel(second));
    rerender(panel(first));
    fireEvent.keyDown(edit('A', '9'), { key: 'Escape' });
    expect(drafts.mock.calls).not.toContainEqual(['a', 3]);
    expect(drafts.mock.calls.at(-1)).toEqual(['a', 7]);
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
