import { fireEvent, screen } from '@testing-library/react';
import type { PrefLeaf } from '@weasel-js/prefs';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { f } from '../config/builder';
import { withConfigValueAt } from '../config/path';
import { resolveConfigSchema } from '../config/resolve';
import type { LeafRenderer } from '../config/types';
import { ControlPanel } from './ControlPanel';

function Panel({ schema }: { schema: Parameters<typeof resolveConfigSchema>[0] }) {
  const resolved = resolveConfigSchema(schema);
  const [config, setConfig] = useState<Record<string, unknown>>(
    schema.defaults() as Record<string, unknown>,
  );
  return (
    <>
      <ControlPanel
        schema={resolved}
        config={config}
        setConfig={(path, value) => setConfig((prev) => withConfigValueAt(prev, path, value))}
      />
      <output data-testid="config">{JSON.stringify(config)}</output>
    </>
  );
}

const config = (): unknown => JSON.parse(screen.getByTestId('config').textContent ?? '');
const open = (label: string): void => {
  fireEvent.click(screen.getByRole('button', { name: `Edit ${label}` }));
};
const done = (): void => {
  fireEvent.click(screen.getByRole('button', { name: 'Done' }));
};

describe('a control panel row for a leaf made of other leaves', () => {
  it('edits one field of an object in a dialog and writes the object whole', () => {
    renderWithIcons(
      <Panel schema={f.schema({ stop: f.object({ on: f.boolean(false), at: f.number(1) }) })} />,
    );
    open('Stop');
    fireEvent.click(screen.getByRole('checkbox', { name: 'On' }));
    done();
    expect(config()).toEqual({ stop: { on: true, at: 1 } });
  });

  it('edits one entry of a typed list', () => {
    renderWithIcons(
      <Panel schema={f.schema({ flags: f.list([false, false], f.boolean(true).label('Flag')) })} />,
    );
    open('Flags');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Flag 2' }));
    done();
    expect(config()).toEqual({ flags: [false, true] });
  });

  it('edits one value of a map under its key', () => {
    renderWithIcons(
      <Panel
        schema={f.schema({
          on: f.map({ left: false, right: false }, f.boolean(true).label('Flag')),
        })}
      />,
    );
    open('On');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Flag right' }));
    done();
    expect(config()).toEqual({ on: { left: false, right: true } });
  });

  it("edits a field of a union's variant, keeping the tag", () => {
    const schema = f.schema({
      ramp: f.union('type', {
        linear: f.object({ soft: f.boolean(false) }),
        radial: f.object({ wide: f.boolean(false) }),
      }),
    });
    renderWithIcons(<Panel schema={schema} />);
    open('Ramp');
    expect(screen.queryByRole('checkbox', { name: 'Wide' })).toBeNull();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Soft' }));
    done();
    expect(config()).toEqual({ ramp: { type: 'linear', soft: true } });
  });

  it('runs an action from its row', () => {
    const run = vi.fn();
    renderWithIcons(<Panel schema={f.schema({ wipe: f.action(run) })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Wipe' }));
    expect(run).toHaveBeenCalledWith(expect.objectContaining({ path: 'wipe' }));
  });
});

describe('a control panel row for a list of strings', () => {
  it('draws each entry as a textarea when the item asks for one', () => {
    const resolved = resolveConfigSchema(
      f.schema({ notes: f.list(['a'], f.string('').textarea()) }),
    );
    renderWithIcons(
      <ControlPanel schema={resolved} config={{ notes: ['a'] }} setConfig={() => {}} />,
    );
    open('Notes');
    expect(document.querySelector('textarea')).not.toBeNull();
  });
});

describe('a compound readout row', () => {
  it('shows its entries in a dialog that takes no edit and writes nothing at Done', () => {
    const setConfig = vi.fn();
    const tags = {
      kind: 'list',
      name: 'Tags',
      description: '',
      default: [],
      item: { kind: 'string', name: 'Tag', description: '', default: '' },
      readout: true,
    } as unknown as PrefLeaf;
    renderWithIcons(
      <ControlPanel
        schema={resolveConfigSchema(f.prefs({ name: 'Tags', members: { tags } }), [])}
        config={{ tags: ['red'] }}
        setConfig={setConfig}
      />,
    );
    open('Tags');
    const entry = screen.getByDisplayValue('red');
    expect(entry).toHaveAttribute('readonly');
    fireEvent.change(entry, { target: { value: 'blue' } });
    done();
    expect(setConfig).not.toHaveBeenCalled();
  });
});

describe("a text list's dialog", () => {
  const draw = (
    schema: Parameters<typeof resolveConfigSchema>[0],
    renderers: Record<string, LeafRenderer> = {},
  ) =>
    renderWithIcons(
      <ControlPanel
        schema={resolveConfigSchema(schema)}
        config={schema.defaults() as Record<string, unknown>}
        setConfig={() => {}}
        renderers={renderers}
      />,
    );

  it('draws an entry by a renderer registered at its path', () => {
    draw(f.schema({ tags: f.list(['a', 'b']) }), {
      'tags.0': (ctx) => <span>first:{String(ctx.value)}</span>,
    });
    fireEvent.click(screen.getByRole('button', { name: 'Edit Tags' }));
    expect(screen.getByText('first:a')).toBeInTheDocument();
  });

  it("shows the list's placeholder in an empty entry", () => {
    draw(f.schema({ tags: f.list(['']).placeholder('a tag') }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit Tags' }));
    expect(screen.getByRole('textbox')).toHaveAttribute('placeholder', 'a tag');
  });
});
