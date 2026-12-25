import { fireEvent, render, screen, within } from '@testing-library/react';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import { describe, expect, it, vi } from 'vitest';
import { f } from '../config/builder';
import { resolveConfigSchema } from '../config/resolve';
import { ControlMatrix, type ControlMatrixColumn } from './ControlMatrix';

const flag = (name: string): PrefLeaf =>
  ({ kind: 'boolean', name, description: '', default: true }) as PrefLeaf;
const num = (name: string): PrefLeaf =>
  ({ kind: 'number', name, description: '', default: 4 }) as PrefLeaf;

// The schema the settings live in, which the matrix is not drawn from.
const dialog: PrefGroup = {
  name: 'Dialog',
  children: {
    on: flag('On'),
    open: flag('Open'),
    view: { name: 'View', children: { size: num('Size') } },
  },
};

const look = () => ({
  glow: f.number(0.25).label('Glow').showIf({ path: 'on' }),
  rim: f.number(1).label('Rim').enableIf({ path: 'open' }),
  size: f.alias('view.size'),
  gate: f.alias('open'),
});
const schema = resolveConfigSchema(
  f.schema({ looks: f.group({ defaults: f.group(look()), window: f.group(look()) }) }),
  [],
  dialog,
);

const columns: ControlMatrixColumn[] = [
  { key: 'looks.defaults', label: 'Def', title: 'Defaults' },
  { key: 'looks.window', label: 'Win', title: 'Window' },
];
const rows = [
  { key: 'glow' },
  { key: 'rim' },
  { key: 'size', label: 'Size' },
  { key: 'gate', label: 'Gate' },
];
const held = { glow: 0.25, rim: 1 };

function setup(config: Record<string, unknown>) {
  const setConfig = vi.fn();
  render(
    <ControlMatrix
      schema={schema}
      over={dialog}
      columns={columns}
      rows={rows}
      config={{ looks: { defaults: held, window: held }, ...config }}
      auto={new Set()}
      setConfig={setConfig}
    />,
  );
  return setConfig;
}

describe('<ControlMatrix> over another schema', () => {
  it('shows and enables a cell by a pref of that schema, read at its default where the config holds nothing', () => {
    setup({});
    expect(screen.getByRole('button', { name: 'Defaults Glow' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Defaults Rim' })).toBeEnabled();
  });

  it("hides and disables a cell by that pref's value in the config", () => {
    setup({ on: false, open: false });
    expect(screen.queryByRole('button', { name: 'Defaults Glow' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Defaults Rim' })).toBeDisabled();
  });

  it("opens an alias's cell on the leaf of that schema, which writes at its path", () => {
    const setConfig = setup({ view: { size: 7 } });
    fireEvent.click(screen.getByRole('button', { name: 'Defaults Size' }));
    const field = within(screen.getByRole('dialog')).getByRole('spinbutton', { name: 'Size' });
    expect(field).toHaveValue('7');
    fireEvent.change(field, { target: { value: '9' } });
    fireEvent.blur(field);
    expect(setConfig).toHaveBeenCalledWith('view.size', 9);
  });

  it("summarizes an alias's cell from the leaf of that schema: its value, or its default", () => {
    setup({ view: { size: 7 } });
    expect(screen.getByRole('button', { name: 'Defaults Size' })).toHaveTextContent('7');
    expect(screen.getByRole('button', { name: 'Window Size' })).toHaveTextContent('7');
  });

  it("reads an alias's cell at the leaf's default where the config holds nothing", () => {
    setup({});
    expect(screen.getByRole('button', { name: 'Defaults Size' })).toHaveTextContent('4');
  });

  it("flips the leaf an alias's switch shows, at that leaf's path", () => {
    const setConfig = setup({});
    const gate = screen.getByRole('switch', { name: 'Window Gate' });
    expect(gate).toBeChecked();
    fireEvent.click(gate);
    expect(setConfig).toHaveBeenCalledWith('open', false);
  });

  it("offers no Inherit for an alias's cell, which holds no value of its own to give up", () => {
    const setConfig = setup({});
    fireEvent.click(screen.getByRole('switch', { name: 'Window Gate' }), { altKey: true });
    expect(setConfig).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Window Size' }));
    expect(
      within(screen.getByRole('dialog')).queryByRole('button', { name: 'Inherit' }),
    ).toBeNull();
  });
});

describe("<ControlMatrix> an alias's enum cell", () => {
  const target = resolveConfigSchema(
    f.schema({
      view: f.group({ mode: f.enum<string>('hard', ['hard', 'soft']).label('Mode') }),
    }),
  ).group;
  const aliased = resolveConfigSchema(
    f.schema({ looks: f.group({ window: f.group({ mode: f.alias('view.mode') }) }) }),
    [],
    target,
  );

  it('lists its options as radios, writes at the leaf it shows, and closes on a choice', () => {
    const setConfig = vi.fn();
    render(
      <ControlMatrix
        schema={aliased}
        over={target}
        columns={[{ key: 'looks.window', label: 'Win', title: 'Window' }]}
        rows={[{ key: 'mode', label: 'Mode' }]}
        config={{ view: { mode: 'hard' } }}
        auto={new Set()}
        setConfig={setConfig}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Window Mode' }));
    const popover = screen.getByRole('dialog', { name: 'Window Mode' });
    expect(popover.querySelectorAll('input[type="radio"]')).toHaveLength(2);
    fireEvent.click(within(popover).getByRole('radio', { name: 'soft' }));
    expect(setConfig).toHaveBeenCalledWith('view.mode', 'soft');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe("<ControlMatrix> field leaves, by the schema each cell's leaf lives in", () => {
  const target: PrefGroup = {
    name: 'Dialog',
    children: {
      view: {
        name: 'View',
        children: {
          spacing: num('Spacing'),
          follows: {
            kind: 'field',
            name: 'Follows',
            description: '',
            default: '',
            kinds: ['number'],
          } as PrefLeaf,
        },
      },
    },
  };
  const tracks = {
    kind: 'field',
    name: 'Tracks',
    description: '',
    default: '',
    kinds: ['number'],
  } as PrefLeaf;
  const resolved = resolveConfigSchema(
    f.schema({
      looks: f.group({
        defaults: f.group({ glow: f.number(0.25).label('Glow'), follows: f.alias('view.follows') }),
      }),
    }),
    [],
    target,
  );
  // The builder has no field leaf, so the matrix's own one is put into the resolved tree.
  const looks = resolved.group.children.looks as PrefGroup;
  const defaults = looks.children.defaults as PrefGroup;
  const fielded = {
    ...resolved,
    group: {
      ...resolved.group,
      children: {
        looks: {
          ...looks,
          children: { defaults: { ...defaults, children: { ...defaults.children, tracks } } },
        },
      },
    },
  };
  const draw = () =>
    render(
      <ControlMatrix
        schema={fielded}
        over={target}
        columns={columns.slice(0, 1)}
        rows={[
          { key: 'follows', label: 'Follows' },
          { key: 'tracks', label: 'Tracks' },
        ]}
        config={{
          view: { follows: 'view.spacing' },
          looks: { defaults: { tracks: 'looks.defaults.glow' } },
        }}
        setConfig={vi.fn()}
      />,
    );

  it('shows the same label for an alias to a field leaf in over, closed and open', () => {
    draw();
    const cell = screen.getByRole('button', { name: 'Defaults Follows' });
    expect(cell).toHaveTextContent('Spacing (view.spacing)');
    fireEvent.click(cell);
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Spacing (view.spacing)');
  });

  it("keeps an own cell's choices to the matrix's schema", () => {
    draw();
    expect(screen.getByRole('button', { name: 'Defaults Tracks' })).toHaveTextContent(
      'Glow (looks.defaults.glow)',
    );
  });
});
