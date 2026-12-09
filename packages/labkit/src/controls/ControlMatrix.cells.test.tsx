import { fireEvent, render, screen, within } from '@testing-library/react';
import type { PrefLeaf } from '@weasel-js/prefs';
import { Disabled, ReadOnly } from '@weasel-js/ui/components/Disabled';
import { describe, expect, it, vi } from 'vitest';
import { f } from '../config/builder';
import { resolveConfigSchema } from '../config/resolve';
import type { ResolvedConfig } from '../config/types';
import { ControlMatrix } from './ControlMatrix';

const COLUMNS = [
  { key: 'a', label: 'A', title: 'Alpha' },
  { key: 'b', label: 'B', title: 'Beta' },
];

function matrix(
  schema: ResolvedConfig,
  rows: { key: string; summary?: (v: unknown) => string }[],
  config: Record<string, unknown>,
) {
  const setConfig = vi.fn();
  const props = { columns: COLUMNS, rows, config, auto: new Set<string>(), setConfig };
  const utils = render(<ControlMatrix schema={schema} {...props} />);
  return {
    setConfig,
    rerender: (next: ResolvedConfig) => utils.rerender(<ControlMatrix schema={next} {...props} />),
  };
}

/** A schema of two columns, each holding `leaves` as written, with no builder in between. */
function rawSchema(
  leaves: Record<string, PrefLeaf>,
  extra: Partial<ResolvedConfig> = {},
): ResolvedConfig {
  const column = { name: '', children: leaves };
  return {
    group: { name: '', children: { a: column, b: column } },
    sections: [],
    showIf: new Map(),
    renderers: {},
    dialogs: {},
    ...extra,
  };
}

describe('<ControlMatrix> cells', () => {
  it('shows a typed number at full precision, as its editor does', () => {
    const schema = resolveConfigSchema(
      f.schema({
        a: f.group({ v: f.number(0.25).input().label('V') }),
        b: f.group({ v: f.number(0.25).input().label('V') }),
      }),
      [],
    );
    matrix(schema, [{ key: 'v' }], { a: { v: 0.25 }, b: { v: 1.5 } });
    expect(screen.getByRole('button', { name: 'Alpha V' }).textContent).toBe('0.25');
    expect(screen.getByRole('button', { name: 'Beta V' }).textContent).toBe('1.5');
  });

  it('describes a cell by the value it shows', () => {
    const schema = resolveConfigSchema(
      f.schema({
        a: f.group({ v: f.number(3).label('V') }),
        b: f.group({ v: f.number(3).label('V') }),
      }),
      [],
    );
    matrix(schema, [{ key: 'v' }], { a: { v: 3 }, b: { v: 7 } });
    expect(screen.getByRole('button', { name: 'Beta V' })).toHaveAccessibleDescription('7');
  });

  it('writes nothing from a read-only switch or swatch', () => {
    const schema = rawSchema({
      on: {
        kind: 'boolean',
        name: 'On',
        description: '',
        default: false,
        readout: true,
      } as PrefLeaf,
      ink: {
        kind: 'color',
        name: 'Ink',
        description: '',
        default: '#ff0000',
        readout: true,
      } as PrefLeaf,
    });
    const { setConfig } = matrix(schema, [{ key: 'on' }, { key: 'ink' }], {
      a: { on: true, ink: '#ff0000' },
      b: { on: false, ink: '#00ff00' },
    });
    const sw = screen.getByRole('switch', { name: 'Alpha On' });
    expect(sw).toHaveAttribute('aria-readonly', 'true');
    fireEvent.click(sw);
    expect(document.querySelector('input[type="color"]')).toBeNull();
    expect(setConfig).not.toHaveBeenCalled();
  });

  it('hands no read-only cell back to inheritance, by Alt-click or Inherit', () => {
    const number = { kind: 'number', name: 'N', description: '', default: 0, readout: true };
    const schema = rawSchema({
      on: {
        kind: 'boolean',
        name: 'On',
        description: '',
        default: false,
        readout: true,
      } as PrefLeaf,
      n: number as PrefLeaf,
    });
    const { setConfig } = matrix(schema, [{ key: 'on' }, { key: 'n' }], {
      a: { on: true, n: 1 },
      b: { on: false, n: 2 },
    });
    fireEvent.click(screen.getByRole('switch', { name: 'Beta On' }), { altKey: true });
    expect(setConfig).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Beta N' }));
    expect(screen.getByRole('button', { name: 'Inherit' })).toBeDisabled();
  });

  it('holds every cell inside a Disabled or ReadOnly scope', () => {
    const schema = resolveConfigSchema(
      f.schema({
        a: f.group({ on: f.boolean(true).label('On'), ink: f.color('#ff0000').label('Ink') }),
        b: f.group({ on: f.boolean(true).label('On'), ink: f.color('#ff0000').label('Ink') }),
      }),
      [],
    );
    const setConfig = vi.fn();
    const props = {
      schema,
      columns: COLUMNS,
      rows: [{ key: 'on' }, { key: 'ink' }],
      config: { a: { on: true, ink: '#ff0000' }, b: { on: false, ink: '#00ff00' } },
      auto: new Set<string>(),
      setConfig,
    };
    const view = render(
      <Disabled>
        <ControlMatrix {...props} />
      </Disabled>,
    );
    expect(screen.getByRole('switch', { name: 'Beta On' })).toBeDisabled();
    expect(screen.getByLabelText('Beta Ink')).toBeDisabled();
    view.rerender(
      <ReadOnly>
        <ControlMatrix {...props} />
      </ReadOnly>,
    );
    const sw = screen.getByRole('switch', { name: 'Beta On' });
    expect(sw).toHaveAttribute('aria-readonly', 'true');
    fireEvent.click(sw);
    fireEvent.click(sw, { altKey: true });
    expect(document.querySelector('input[type="color"]')).toBeNull();
    expect(setConfig).not.toHaveBeenCalled();
  });

  it('keeps a cell disabled for a reason focusable, saying why, and flips nothing', () => {
    const on = {
      kind: 'boolean',
      name: 'On',
      description: '',
      default: false,
      enableIf: { path: 'live' },
      disabledReason: 'Turn on Live first',
    } as PrefLeaf;
    const column = { name: '', children: { on } };
    const live = { kind: 'boolean', name: 'Live', description: '', default: false } as PrefLeaf;
    const schema = rawSchema({}, { group: { name: '', children: { live, a: column, b: column } } });
    const { setConfig } = matrix(schema, [{ key: 'on' }], {
      live: false,
      a: { on: false },
      b: { on: false },
    });
    const sw = screen.getByRole('switch', { name: 'Beta On' });
    expect(sw).toBeEnabled();
    expect(sw).toHaveAttribute('aria-disabled', 'true');
    expect(sw).toHaveAccessibleDescription('Turn on Live first');
    fireEvent.click(sw);
    expect(setConfig).not.toHaveBeenCalled();
  });

  it("gives an enum's popover the setting's description", () => {
    const shade = () =>
      f
        .enum('flat', [
          { value: 'flat', label: 'Flat' },
          { value: 'soft', label: 'Soft' },
        ])
        .label('Shading')
        .describe('How the shape is lit.');
    const schema = resolveConfigSchema(
      f.schema({ a: f.group({ shade: shade() }), b: f.group({ shade: shade() }) }),
      [],
    );
    matrix(schema, [{ key: 'shade' }], { a: { shade: 'flat' }, b: { shade: 'soft' } });
    fireEvent.click(screen.getByRole('button', { name: 'Beta Shading' }));
    const dialog = screen.getByRole('dialog', { name: 'Beta Shading' });
    // Each help's text is portaled to the body, hidden: the row label's, and now the popover field's.
    const described = screen
      .getAllByText('How the shape is lit.')
      .map((help) => dialog.querySelector(`[aria-describedby~="${help.id}"]`));
    expect(described.some((el) => el !== null)).toBe(true);
  });

  it('shows a boolean or color row through its summary, opening the popover', () => {
    const schema = resolveConfigSchema(
      f.schema({
        a: f.group({ on: f.boolean(true).label('On') }),
        b: f.group({ on: f.boolean(true).label('On') }),
      }),
      [],
    );
    const { setConfig } = matrix(
      schema,
      [{ key: 'on', summary: (v) => (v ? 'Enabled' : 'Disabled') }],
      { a: { on: true }, b: { on: false } },
    );
    expect(screen.queryByRole('switch', { name: 'Alpha On' })).toBeNull();
    const cell = screen.getByRole('button', { name: 'Beta On' });
    expect(cell.textContent).toBe('Disabled');
    fireEvent.click(cell);
    expect(screen.getByRole('dialog', { name: 'Beta On' })).toBeTruthy();
    expect(setConfig).not.toHaveBeenCalled();
  });

  it('edits a color with alpha in the popover, not a picker that cannot hold its alpha', () => {
    const schema = resolveConfigSchema(
      f.schema({
        a: f.group({ ink: f.color('#ff000080').alpha().label('Ink') }),
        b: f.group({ ink: f.color('#ff000080').alpha().label('Ink') }),
      }),
      [],
    );
    matrix(schema, [{ key: 'ink' }], { a: { ink: '#ff000080' }, b: { ink: '#00ff0080' } });
    expect(document.querySelector('input[type="color"]')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Alpha Ink' }));
    expect(screen.getByRole('dialog', { name: 'Alpha Ink' })).toBeTruthy();
  });

  it('reads and writes an encoded cell with the settings beside it', () => {
    // On where the stored value matches the sibling `want`.
    const encoding = {
      read: (stored: unknown, siblings: Record<string, unknown> | undefined) =>
        stored === siblings?.['want'],
      write: (on: boolean, siblings: Record<string, unknown> | undefined) =>
        on ? siblings?.['want'] : 'off',
    };
    const schema = rawSchema({
      on: { kind: 'boolean', name: 'On', description: '', default: false, encoding } as PrefLeaf,
      want: { kind: 'string', name: 'Want', description: '', default: 'x' } as PrefLeaf,
    });
    const { setConfig } = matrix(schema, [{ key: 'on' }], {
      a: { on: 'x', want: 'x' },
      b: { on: 'off', want: 'y' },
    });
    expect(screen.getByRole('switch', { name: 'Alpha On' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    fireEvent.click(screen.getByRole('switch', { name: 'Beta On' }));
    expect(setConfig).toHaveBeenCalledWith('b.on', 'y');
  });

  it('opens a boolean with a dialog of its own, rather than flipping it', () => {
    const on = () =>
      f
        .boolean(false)
        .label('On')
        .dialog(() => 'Confirm it');
    const schema = resolveConfigSchema(
      f.schema({ a: f.group({ on: on() }), b: f.group({ on: on() }) }),
      [],
    );
    const { setConfig } = matrix(schema, [{ key: 'on' }], { a: { on: false }, b: { on: true } });
    expect(screen.queryByRole('switch')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Alpha On' }));
    expect(screen.getByRole('dialog', { name: 'Alpha On' })).toBeTruthy();
    expect(setConfig).not.toHaveBeenCalled();
  });

  it('draws an enum with a renderer of its own in its popover, not the stock options', () => {
    const shape = () =>
      f
        .enum('a', [
          { value: 'a', label: 'Ay' },
          { value: 'b', label: 'Bee' },
        ])
        .label('Shape')
        .render(() => <span>custom shape</span>);
    const schema = resolveConfigSchema(
      f.schema({ a: f.group({ shape: shape() }), b: f.group({ shape: shape() }) }),
      [],
    );
    matrix(schema, [{ key: 'shape' }], { a: { shape: 'a' }, b: { shape: 'b' } });
    fireEvent.click(screen.getByRole('button', { name: 'Alpha Shape' }));
    const dialog = screen.getByRole('dialog', { name: 'Alpha Shape' });
    expect(within(dialog).getByText('custom shape')).toBeTruthy();
    expect(within(dialog).queryByRole('radio')).toBeNull();
  });

  it('draws an open editor from the schema it now has', () => {
    const at = (name: string) =>
      resolveConfigSchema(
        f.schema({
          a: f.group({ v: f.number(3).range(0, 10).label(name) }),
          b: f.group({ v: f.number(3).range(0, 10).label(name) }),
        }),
        [],
      );
    const { rerender } = matrix(at('Old'), [{ key: 'v' }], { a: { v: 3 }, b: { v: 3 } });
    fireEvent.click(screen.getByRole('button', { name: 'Alpha Old' }));
    rerender(at('New'));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('New')).toBeTruthy();
    expect(within(dialog).queryByText('Old')).toBeNull();
  });
});
