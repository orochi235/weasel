import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Disabled } from '@weasel-js/ui/components/Disabled';
import { I18nProvider } from '@weasel-js/ui/field-locale';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { AUTO } from '../config/auto';
import { EnumNode, f } from '../config/builder';
import { withConfigValueAt } from '../config/path';
import { resolveConfigSchema } from '../config/resolve';
import { ControlMatrix, type ControlMatrixColumn } from './ControlMatrix';

const look = () => ({
  background: f.boolean(true).label('Background'),
  fill: f.color('#336699').label('Fill'),
  glow: f.number(0.25).range(0, 1).step(0.05).label('Glow').describe('Halo around the shape.'),
  shading: f.enum('flat', [
    { value: 'flat', label: 'Flat' },
    { value: 'soft', label: 'Soft' },
  ]),
});

const schema = resolveConfigSchema(
  f.schema({
    looks: f.group({
      defaults: f.group(look()),
      window: f.group(look()),
      // An arrow has no fill.
      arrow: f.group({ background: look().background, glow: look().glow, shading: look().shading }),
    }),
  }),
  [],
);

const columns: ControlMatrixColumn[] = [
  { key: 'looks.defaults', label: 'Def', title: 'Defaults' },
  { key: 'looks.window', label: 'Win', title: 'Window' },
  { key: 'looks.arrow', label: 'Arr', title: 'Arrow' },
];
const rows = [{ key: 'background' }, { key: 'fill' }, { key: 'glow' }, { key: 'shading' }];

const value = { background: true, fill: '#336699', glow: 0.25, shading: 'flat' };
const config = {
  looks: {
    defaults: value,
    window: { ...value, glow: 0.5 },
    arrow: { background: true, glow: 0.25, shading: 'soft' },
  },
};

function setup(over: Partial<Parameters<typeof ControlMatrix>[0]> = {}) {
  const setConfig = vi.fn();
  const utils = render(
    <ControlMatrix
      schema={schema}
      columns={columns}
      rows={rows}
      config={config}
      auto={new Set(['looks.window.background', 'looks.window.fill', 'looks.arrow.glow'])}
      setConfig={setConfig}
      {...over}
    />,
  );
  return { setConfig, ...utils };
}

const cell = (name: string) => screen.getByLabelText(name, { exact: false });

describe('<ControlMatrix>', () => {
  it('draws a table of settings by scopes, labels from the schema', () => {
    setup();
    const table = screen.getByRole('table');
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((h) => h.textContent),
    ).toEqual(['Def', 'Win', 'Arr']);
    expect(
      within(table)
        .getAllByRole('rowheader')
        .map((h) => h.textContent),
    ).toEqual(['Background', 'Fill', 'Glow', 'Shading']);
    // The row's help takes no focus of its own: the row's first control carries it.
    expect(screen.queryByRole('button', { name: 'About Glow' })).toBeNull();
    expect(
      screen.getByText('Glow').closest('tr')?.querySelector('[aria-describedby]'),
    ).not.toBeNull();
  });

  it('shows numbers at their step precision and enums by label', () => {
    setup();
    expect(cell('Defaults Glow').textContent).toBe('0.25');
    expect(cell('Window Glow').textContent).toBe('0.50');
    expect(cell('Arrow Shading').textContent).toBe('Soft');
  });

  it('draws a dash for a scope with no such setting', () => {
    setup();
    const none = screen.getByLabelText('Arrow has no Fill');
    expect(none.textContent).toBe('—');
    expect(none.closest('td')?.className).toMatch(/is-missing/);
    expect(none.closest('td')?.querySelector('button, input')).toBeNull();
  });

  it('ghosts an inherited cell and names where it inherits from', () => {
    setup();
    const inherited = screen.getByRole('switch', { name: 'Window Background, from Defaults' });
    expect(inherited.closest('td')?.className).toMatch(/is-inherited/);
    const pinned = screen.getByRole('switch', { name: 'Defaults Background' });
    expect(pinned.closest('td')?.className).not.toMatch(/is-inherited/);
  });

  it('takes the inherit hint from a prop', () => {
    setup({ inheritHint: (c) => `${c.title} follows the default` });
    expect(
      screen.getByRole('switch', { name: 'Window Background, Window follows the default' }),
    ).toBeTruthy();
  });

  it('hands an inherited color cell its tooltip trigger, as every other cell', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    setup();
    const said = error.mock.calls.map((c) => String(c[0]));
    error.mockRestore();
    expect(said.filter((m) => m.includes('Focusable'))).toEqual([]);
  });

  it('flips a boolean in place, which pins it', () => {
    const { setConfig } = setup();
    fireEvent.click(screen.getByRole('switch', { name: /^Window Background/ }));
    expect(setConfig).toHaveBeenCalledWith('looks.window.background', false);
  });

  it('keeps focus on a switch that pins its inherited value', async () => {
    const write = vi.fn();
    function Owner() {
      const [auto, setAuto] = useState<ReadonlySet<string>>(new Set(['looks.window.background']));
      return (
        <ControlMatrix
          {...{ schema, config, rows, columns, auto }}
          setConfig={(path, value) => {
            write(path, value);
            setAuto(new Set());
          }}
        />
      );
    }
    render(<Owner />);
    const control = screen.getByRole('switch', { name: /^Window Background/ });
    control.focus();
    await userEvent.keyboard(' ');
    expect(write).toHaveBeenCalledWith('looks.window.background', false);
    expect(screen.getByRole('switch', { name: 'Window Background' })).toBe(control);
    expect(control).toHaveFocus();
  });

  it('formats a number summary using the editor locale', () => {
    const fractional = withConfigValueAt(config, 'looks.window.glow', 0.5);
    render(
      <I18nProvider locale="de-DE">
        <ControlMatrix {...{ schema, rows, columns }} config={fractional} setConfig={vi.fn()} />
      </I18nProvider>,
    );
    expect(cell('Window Glow')).toHaveTextContent('0,5');
  });

  it('shows a saved CSS color in its inline picker', () => {
    setup({
      auto: new Set(),
      config: withConfigValueAt(config, 'looks.window.fill', 'rgb(255, 0, 0)'),
    });
    expect(cell('Window Fill')).toHaveValue('#ff0000');
  });

  it('opens a color picker in place, which pins it', () => {
    const { setConfig } = setup();
    const swatch = cell('Window Fill') as HTMLInputElement;
    expect(swatch.type).toBe('color');
    fireEvent.change(swatch, { target: { value: '#ff0000' } });
    expect(setConfig).toHaveBeenCalledWith('looks.window.fill', '#ff0000');
  });

  it('draws an unset color as unset, and clears a set one from its popover', () => {
    const edge = resolveConfigSchema(
      f.schema({
        a: f.group({ edge: f.color('').label('Edge') }),
        b: f.group({ edge: f.color('').label('Edge') }),
      }),
      [],
    );
    const setConfig = vi.fn();
    render(
      <ControlMatrix
        schema={edge}
        columns={[
          { key: 'a', label: 'A', title: 'Alpha' },
          { key: 'b', label: 'B', title: 'Beta' },
        ]}
        rows={[{ key: 'edge' }]}
        config={{ a: { edge: null }, b: { edge: '#ff0000' } }}
        auto={new Set()}
        setConfig={setConfig}
      />,
    );
    expect(screen.getByRole('button', { name: 'Alpha Edge, unset' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Beta Edge' }));
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(setConfig).toHaveBeenCalledWith('b.edge', null);
  });

  it('edits any other cell in a popover holding the panel control, which pins it', () => {
    const { setConfig } = setup();
    fireEvent.click(cell('Window Glow'));
    const dialog = screen.getByRole('dialog', { name: 'Window Glow' });
    fireEvent.change(within(dialog).getByRole('slider'), { target: { value: '0.75' } });
    expect(setConfig).toHaveBeenCalledWith('looks.window.glow', 0.75);
  });

  it('names a popover row with a plain label, not an auto toggle that does nothing', () => {
    setup();
    fireEvent.click(cell('Window Glow'));
    const dialog = screen.getByRole('dialog', { name: 'Window Glow' });
    expect(within(dialog).getByText('Glow')).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Pin Glow' })).toBeNull();
  });

  it('lists an enum cell’s options in its popover, with no dropdown inside, and closes on a choice', () => {
    const { setConfig } = setup();
    fireEvent.click(cell('Window Shading'));
    const dialog = screen.getByRole('dialog', { name: 'Window Shading' });
    expect(within(dialog).queryByRole('button', { name: /Shading/ })).toBeNull();
    expect(dialog.querySelectorAll('input[type="radio"]')).toHaveLength(2);
    fireEvent.click(within(dialog).getByRole('radio', { name: 'Soft' }));
    expect(setConfig).toHaveBeenCalledWith('looks.window.shading', 'soft');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it.each(['{Enter}', ' '])(
    'leaves arrow navigation open until %s activates the selected radio',
    async (key) => {
      const options = resolveConfigSchema(
        f.schema({
          looks: f.group({
            window: f.group({
              shading: f.enum('flat', ['flat', 'soft', 'glossy']).label('Shading'),
            }),
          }),
        }),
      );
      const writes = vi.fn();
      function Owner() {
        const [value, setValue] = useState(config);
        return (
          <ControlMatrix
            schema={options}
            config={value}
            columns={[columns[1]]}
            rows={[{ key: 'shading' }]}
            setConfig={(path, next) => {
              writes(path, next);
              setValue((before) => withConfigValueAt(before, path, next));
            }}
          />
        );
      }
      render(<Owner />);
      await userEvent.click(cell('Window Shading'));
      screen.getByRole('radio', { name: 'flat' }).focus();
      await userEvent.keyboard('{ArrowRight}{ArrowRight}');
      expect(writes.mock.calls).toEqual([
        ['looks.window.shading', 'soft'],
        ['looks.window.shading', 'glossy'],
      ]);
      expect(screen.getByRole('radio', { name: 'glossy' })).toHaveFocus();
      await userEvent.keyboard(key);
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(writes).toHaveBeenCalledTimes(2);
    },
  );

  it('closes after clearing an enum with Unset', () => {
    const clearable = resolveConfigSchema(
      f.schema({
        looks: f.group({
          window: f.group({
            shading: new EnumNode('flat', {
              clearable: true,
              options: [
                { value: 'flat', label: 'flat' },
                { value: 'soft', label: 'soft' },
              ],
            }).label('Shading'),
          }),
        }),
      }),
    );
    const { setConfig } = setup({
      schema: clearable,
      columns: [columns[1]],
      rows: [{ key: 'shading' }],
    });
    fireEvent.click(cell('Window Shading'));
    fireEvent.click(screen.getByRole('radio', { name: 'Unset' }));
    expect(setConfig).toHaveBeenCalledWith('looks.window.shading', undefined);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('draws an enum cell asking for segments as segments in its popover', () => {
    const segmented = resolveConfigSchema(
      f.schema({
        looks: f.group({
          window: f.group({ side: f.enum('left', ['left', 'right']).toggle().label('Side') }),
        }),
      }),
      [],
    );
    const setConfig = vi.fn();
    render(
      <ControlMatrix
        schema={segmented}
        columns={[{ key: 'looks.window', label: 'Win', title: 'Window' }]}
        rows={[{ key: 'side' }]}
        config={{ looks: { window: { side: 'left' } } }}
        setConfig={setConfig}
      />,
    );
    fireEvent.click(cell('Window Side'));
    const dialog = screen.getByRole('dialog', { name: 'Window Side' });
    expect(dialog.querySelector('input[type="radio"]')).toBeNull();
    fireEvent.click(within(dialog).getByRole('radio', { name: 'right' }));
    expect(setConfig).toHaveBeenCalledWith('looks.window.side', 'right');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('unpins from the popover with Inherit, disabled while already inherited', () => {
    const { setConfig, unmount } = setup();
    fireEvent.click(cell('Window Glow'));
    const inherit = screen.getByRole('button', { name: 'Inherit' });
    expect(inherit).not.toBeDisabled();
    fireEvent.click(inherit);
    expect(setConfig).toHaveBeenCalledWith('looks.window.glow', AUTO);
    unmount();

    setup();
    fireEvent.click(cell('Arrow Glow'));
    expect(screen.getByRole('button', { name: 'Inherit' })).toBeDisabled();
  });

  it('closes an open cell whose row or column the props drop', () => {
    const { rerender } = setup();
    fireEvent.click(cell('Window Glow'));
    expect(screen.getByRole('dialog', { name: 'Window Glow' })).toBeTruthy();
    const props = { schema, config, setConfig: vi.fn() };
    rerender(<ControlMatrix {...props} columns={columns} rows={rows.slice(0, 2)} />);
    expect(screen.queryByRole('dialog')).toBeNull();

    rerender(<ControlMatrix {...props} columns={columns} rows={rows} />);
    fireEvent.click(cell('Window Glow'));
    rerender(<ControlMatrix {...props} columns={columns.slice(0, 1)} rows={rows} />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it("reads the open cell's column, label and inheritance from the props as they change", () => {
    const { rerender } = setup();
    const props = { schema, config, setConfig: vi.fn(), rows };
    fireEvent.click(cell('Window Glow'));
    expect(screen.getByRole('button', { name: 'Inherit' })).toBeTruthy();
    const [defaults, window, arrow] = columns as [
      ControlMatrixColumn,
      ControlMatrixColumn,
      ControlMatrixColumn,
    ];
    rerender(<ControlMatrix {...props} columns={[window, defaults, arrow]} />);
    expect(screen.getByRole('dialog', { name: 'Window Glow' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Inherit' })).toBeNull();
    rerender(<ControlMatrix {...props} columns={columns} />);
    expect(screen.getByRole('button', { name: 'Inherit' })).toBeTruthy();

    const renamed = [defaults, { ...window, title: 'Pane' }, arrow];
    rerender(
      <ControlMatrix
        {...props}
        columns={renamed}
        rows={rows.map((r) => (r.key === 'glow' ? { ...r, label: 'Halo' } : r))}
      />,
    );
    expect(screen.getByRole('dialog', { name: 'Pane Halo' })).toBeTruthy();

    rerender(<ControlMatrix {...props} columns={columns} inherit={false} />);
    expect(screen.queryByRole('button', { name: 'Inherit' })).toBeNull();
    rerender(<ControlMatrix {...props} columns={columns} />);
    expect(screen.getByRole('button', { name: 'Inherit' })).toBeTruthy();
  });

  it('closes an open cell when its owner folds the matrix, and does not reopen it on unfolding', () => {
    const props = {
      schema,
      config,
      setConfig: vi.fn(),
      rows,
      columns,
      onCollapsedChange: () => {},
    };
    for (const title of ['Looks', undefined]) {
      const { rerender, unmount } = render(
        <ControlMatrix {...props} title={title} collapsed={false} />,
      );
      fireEvent.click(cell('Window Glow'));
      expect(screen.getByRole('dialog', { name: 'Window Glow' })).toBeTruthy();
      rerender(<ControlMatrix {...props} title={title} collapsed />);
      expect(screen.queryByRole('dialog')).toBeNull();
      rerender(<ControlMatrix {...props} title={title} collapsed={false} />);
      expect(screen.queryByRole('dialog')).toBeNull();
      unmount();
    }
  });

  it('closes an open cell when its own twisty folds the matrix', () => {
    render(
      <ControlMatrix
        {...{ schema, config, setConfig: vi.fn(), rows, columns }}
        title="Looks"
        collapsible
      />,
    );
    fireEvent.click(cell('Window Glow'));
    expect(screen.getByRole('dialog', { name: 'Window Glow' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Looks/, expanded: true, hidden: true }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('has no Inherit for the fallback column', () => {
    setup();
    fireEvent.click(cell('Defaults Glow'));
    expect(screen.getByRole('dialog', { name: 'Defaults Glow' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Inherit' })).toBeNull();
  });

  it('unpins a pinned cell on Alt-click, without flipping or opening it', () => {
    const { setConfig } = setup();
    fireEvent.click(cell('Window Glow'), { altKey: true });
    expect(setConfig).toHaveBeenCalledWith('looks.window.glow', AUTO);
    expect(screen.queryByRole('dialog')).toBeNull();

    setConfig.mockClear();
    fireEvent.click(screen.getByRole('switch', { name: 'Defaults Background' }), { altKey: true });
    fireEvent.click(screen.getByRole('switch', { name: /^Window Background/ }), { altKey: true });
    // The fallback cannot inherit, and an inherited cell is already unpinned.
    expect(setConfig).not.toHaveBeenCalled();
  });

  it('calls onColumnClick from a header button', () => {
    const onColumnClick = vi.fn();
    setup({ onColumnClick });
    fireEvent.click(screen.getByRole('button', { name: 'Window' }));
    expect(onColumnClick).toHaveBeenCalledWith(columns[1]);
  });

  it.each([undefined, 'Editing is paused'])(
    'holds column header callbacks under Disabled (%s)',
    (reason) => {
      const onColumnClick = vi.fn();
      render(
        <Disabled reason={reason}>
          <ControlMatrix
            {...{ schema, columns, rows, config, onColumnClick }}
            setConfig={vi.fn()}
          />
        </Disabled>,
      );
      const header = screen.getByRole('button', { name: 'Window' });
      if (reason) expect(header).toHaveAttribute('aria-disabled', 'true');
      else expect(header).toBeDisabled();
      fireEvent.click(header);
      expect(onColumnClick).not.toHaveBeenCalled();
    },
  );

  it('draws plain headers without onColumnClick', () => {
    setup();
    expect(screen.queryByRole('button', { name: 'Window' })).toBeNull();
  });

  it('draws a null or false title as no title: headers in their columns, no panel', () => {
    for (const title of [null, false, '']) {
      const onColumnClick = vi.fn();
      const { container, unmount } = setup({ title, onColumnClick });
      expect(container.querySelector('thead.is-lifted')).toBeNull();
      expect(container.querySelector('.lk-control-matrix-panel')).toBeNull();
      const header = container.querySelector('thead') as HTMLElement;
      fireEvent.click(within(header).getByRole('button', { name: 'Window' }));
      expect(onColumnClick).toHaveBeenCalledWith(columns[1]);
      unmount();
    }
  });
});
