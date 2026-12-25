import { fireEvent, render, screen, within } from '@testing-library/react';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import { PARAMS_TEXT_WAIT_MS } from '@weasel-js/ui/components/Prefs';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { f } from '../config/builder';
import { resolveConfigSchema } from '../config/resolve';
import { ControlPanel } from './ControlPanel';

describe('<ControlPanel> group drawn as a bar', () => {
  const schema = () =>
    resolveConfigSchema(
      f.schema({
        text: f.group({ bold: f.boolean(false), size: f.number(12) }).as('bar'),
      }),
      [],
    );

  it('is one line of bar forms under no heading', () => {
    render(
      <ControlPanel
        schema={schema()}
        config={{ text: { bold: false, size: 12 } }}
        setConfig={vi.fn()}
      />,
    );
    const bar = screen.getByRole('toolbar');
    expect(screen.queryByRole('heading')).toBeNull();
    // A flag is a checkbox in a row and a button in a bar.
    expect(within(bar).getByRole('button', { name: /bold/i })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(within(bar).queryByRole('checkbox')).toBeNull();
    expect(bar.querySelector('[data-bar-label]')).not.toBeNull();
  });

  it('fuses paired toggle flags into one control', () => {
    const paired = resolveConfigSchema(
      f.schema({
        text: f
          .group({
            bold: f.boolean(false).toggle().pair({ with: 'text.italic', label: 'Style' }),
            italic: f.boolean(false).toggle(),
          })
          .as('bar'),
      }),
      [],
    );
    render(
      <ControlPanel
        schema={paired}
        config={{ text: { bold: false, italic: false } }}
        setConfig={vi.fn()}
      />,
    );
    const style = screen.getByRole('group', { name: 'Style' });
    expect(within(style).getByRole('button', { name: /bold/i })).toBeInTheDocument();
    expect(within(style).getByRole('button', { name: /italic/i })).toBeInTheDocument();
  });

  it("hands a fused flag's encoding the object it is a field of", () => {
    const base = resolveConfigSchema(
      f.schema({
        text: f
          .group({
            bold: f.boolean(false).toggle().pair({ with: 'text.italic', label: 'Style' }),
            italic: f.boolean(false).toggle(),
          })
          .as('bar'),
      }),
      [],
    );
    const text = base.group.children.text as PrefGroup;
    const encoding = {
      read: (_v: unknown, siblings?: Record<string, unknown>) => siblings?.lock === 'on',
      write: (on: boolean, siblings?: Record<string, unknown>) => `${on}:${String(siblings?.lock)}`,
    };
    const bold = { ...text.children.bold, encoding } as PrefLeaf;
    const schema = {
      ...base,
      group: {
        ...base.group,
        children: {
          ...base.group.children,
          text: { ...text, children: { ...text.children, bold } },
        },
      },
    };
    const setConfig = vi.fn();
    render(
      <ControlPanel
        schema={schema}
        config={{ text: { lock: 'on', bold: 'x', italic: false } }}
        setConfig={setConfig}
      />,
    );
    const button = within(screen.getByRole('group', { name: 'Style' })).getByRole('button', {
      name: /bold/i,
    });
    expect(button).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(button);
    expect(setConfig).toHaveBeenCalledWith('text.bold', 'false:on');
  });

  it('keeps an auto leaf its auto readout and toggle', () => {
    const auto = resolveConfigSchema(
      f.schema({
        text: f
          .group({
            bold: f.boolean(false),
            gap: f
              .number(12)
              .auto(() => 18)
              .range(0, 48)
              .label('Gap'),
          })
          .as('bar'),
      }),
      [],
    );
    render(
      <ControlPanel
        schema={auto}
        config={{ text: { bold: false, gap: 12 } }}
        auto={new Set(['text.gap'])}
        setConfig={vi.fn()}
      />,
    );
    const bar = screen.getByRole('toolbar');
    expect(within(bar).getByRole('button', { name: 'Pin Gap' })).toBeInTheDocument();
    expect(within(bar).getByText('auto')).toBeInTheDocument();
  });

  it('opens what does not fit from a button where the group says so', () => {
    const menu = resolveConfigSchema(
      f.schema({
        text: f
          .group({ bold: f.boolean(false), size: f.number(12) })
          .as('bar')
          .overflow('menu'),
      }),
      [],
    );
    render(
      <ControlPanel
        schema={menu}
        config={{ text: { bold: false, size: 12 } }}
        setConfig={vi.fn()}
      />,
    );
    expect(screen.getByRole('toolbar')).toHaveAttribute('data-overflow', 'menu');
  });

  it('writes a cell’s edit at the leaf’s path', () => {
    const setConfig = vi.fn();
    render(
      <ControlPanel
        schema={schema()}
        config={{ text: { bold: false, size: 12 } }}
        setConfig={setConfig}
      />,
    );
    fireEvent.click(within(screen.getByRole('toolbar')).getByRole('button', { name: /bold/i }));
    expect(setConfig).toHaveBeenCalledWith('text.bold', true);
  });
});

describe('<ControlPanel> text in a bar', () => {
  it('waits the lab text wait before it drafts, as a row does', () => {
    vi.useFakeTimers();
    try {
      const schema = resolveConfigSchema(
        f.schema({ text: f.group({ title: f.string('') }).as('bar') }),
        [],
      );
      const draftConfig = vi.fn();
      render(
        <ControlPanel
          schema={schema}
          config={{ text: { title: '' } }}
          setConfig={vi.fn()}
          draftConfig={draftConfig}
        />,
      );
      fireEvent.change(within(screen.getByRole('toolbar')).getByRole('textbox'), {
        target: { value: 'a' },
      });
      expect(draftConfig).not.toHaveBeenCalled();
      act(() => vi.advanceTimersByTime(PARAMS_TEXT_WAIT_MS.lab));
      expect(draftConfig).toHaveBeenCalledWith('text.title', 'a');
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('<ControlPanel> resettable group drawn as a bar', () => {
  it('ends the line with the group reset', () => {
    const schema = resolveConfigSchema(
      f.schema({
        text: f
          .group({ bold: f.boolean(false), size: f.number(12) })
          .label('Text')
          .resettable()
          .as('bar'),
      }),
      [],
    );
    const setConfig = vi.fn();
    render(
      <ControlPanel
        schema={schema}
        config={{ text: { bold: true, size: 12 } }}
        setConfig={setConfig}
      />,
    );
    const bar = screen.getByRole('toolbar');
    fireEvent.click(within(bar).getByRole('button', { name: 'Reset Text' }));
    expect(setConfig).toHaveBeenCalledWith('text', { bold: false, size: 12 });
  });
});

describe('<ControlPanel> resettable groups a bar draws as runs', () => {
  const schema = resolveConfigSchema(
    f.schema({
      on: f.boolean(true).label('On'),
      view: f
        .group({
          type: f
            .group({
              bold: f.boolean(false).label('Bold'),
              style: f
                .group({ italic: f.boolean(false).label('Italic') })
                .label('Style')
                .resettable(),
            })
            .label('Type')
            .as('section')
            .resettable(),
          gone: f
            .group({ dim: f.boolean(false).label('Dim') })
            .label('Gone')
            .showIf({ path: 'on' })
            .resettable(),
          pop: f
            .group({ wide: f.boolean(false).label('Wide') })
            .label('Pop')
            .as('panel')
            .resettable(),
        })
        .label('View')
        .as('bar'),
    }),
    [],
  );
  const draw = (on: boolean) => {
    const setConfig = vi.fn();
    render(
      <ControlPanel
        schema={schema}
        config={{
          on,
          view: {
            type: { bold: true, style: { italic: true } },
            gone: { dim: true },
            pop: { wide: true },
          },
        }}
        setConfig={setConfig}
      />,
    );
    return { setConfig, bar: screen.getByRole('toolbar') };
  };

  it("end the line with each run's reset, at every depth, in a bar that has none", () => {
    const { setConfig, bar } = draw(true);
    expect(within(bar).queryByRole('button', { name: 'Reset View' })).toBeNull();
    fireEvent.click(within(bar).getByRole('button', { name: 'Reset Type' }));
    expect(setConfig).toHaveBeenCalledWith('view.type', { bold: false, style: { italic: false } });
    fireEvent.click(within(bar).getByRole('button', { name: 'Reset Style' }));
    expect(setConfig).toHaveBeenCalledWith('view.type.style', { italic: false });
    expect(within(bar).getByRole('button', { name: 'Reset Gone' })).toBeTruthy();
  });

  it('leave out a hidden run, and a group the bar opens, which carries its own', () => {
    const { bar } = draw(false);
    expect(within(bar).queryByRole('button', { name: 'Reset Gone' })).toBeNull();
    expect(within(bar).queryByRole('button', { name: 'Reset Pop' })).toBeNull();
    fireEvent.click(within(bar).getByRole('button', { name: 'Pop' }));
    expect(screen.getAllByRole('button', { name: 'Reset Pop' })).toHaveLength(1);
  });
});
