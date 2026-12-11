import { fireEvent, screen } from '@testing-library/react';
import { compact } from '@weasel-js/quantity';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { f } from '../config/builder';
import { withConfigValueAt } from '../config/path';
import { resolveConfigSchema } from '../config/resolve';
import { ControlPanel } from './ControlPanel';
import { summarizeLeaf, summarizeValue } from './inDialog';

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

describe('f.list', () => {
  it('summarizes the list on the row and edits it in a dialog', () => {
    const schema = f.schema({
      icons: f.list(['**/node_modules/**', 'dist']).label('Draw as icons'),
    });
    renderWithIcons(<Panel schema={schema} />);
    const trigger = screen.getByRole('button', { name: 'Edit Draw as icons' });
    expect(trigger.textContent).toContain('**/node_modules/**, dist');

    fireEvent.click(trigger);
    const entry = screen.getByRole('textbox', { name: 'Draw as icons 2' });
    fireEvent.change(entry, { target: { value: 'build' } });
    fireEvent.blur(entry);
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getByTestId('config').textContent).toBe(
      JSON.stringify({ icons: ['**/node_modules/**', 'build'] }),
    );
  });

  it('summarizes a list of objects by each entry’s first string field', () => {
    const stroke = f.object({ width: f.number(1), name: f.string('') });
    const schema = f.schema({
      strokes: f
        .list(
          [
            { width: 1.5, name: 'primary' },
            { width: 1, name: 'accent' },
          ],
          stroke,
        )
        .label('Strokes'),
    });
    renderWithIcons(<Panel schema={schema} />);
    const trigger = screen.getByRole('button', { name: 'Edit Strokes' });
    expect(trigger.textContent).toContain('primary, accent');
    expect(trigger.textContent).not.toContain('{');
  });

  it('summarizes an object entry by the summary its schema supplies', () => {
    const stroke = f
      .object({ name: f.string(''), width: f.number(1) })
      .summary((v) => `${v.name} ${v.width}`);
    const schema = f.schema({
      strokes: f.list([{ name: 'primary', width: 1.5 }], stroke).label('Strokes'),
      named: f.map({ a: { name: 'thin', width: 0.5 } }, stroke).label('Named'),
    });
    renderWithIcons(<Panel schema={schema} />);
    expect(screen.getByRole('button', { name: 'Edit Strokes' }).textContent).toContain(
      'primary 1.5',
    );
    expect(screen.getByRole('button', { name: 'Edit Named' }).textContent).toContain(
      '{"a":"thin 0.5"}',
    );
  });

  it('summarizes a union entry by its tag when its variant has no string field', () => {
    const fill = f.union('type', {
      solid: f.object({ alpha: f.number(1) }),
      none: f.object({}),
    });
    const schema = f.schema({
      fills: f.list([{ type: 'solid', alpha: 1 }, { type: 'none' }], fill).label('Fills'),
    });
    renderWithIcons(<Panel schema={schema} />);
    expect(screen.getByRole('button', { name: 'Edit Fills' }).textContent).toContain('solid, none');
  });

  it('is the kind an f.value with a string-array default takes', () => {
    const resolved = resolveConfigSchema(f.schema({ names: f.value(['a']) }));
    expect(resolved.group.children.names).toMatchObject({ kind: 'list' });
  });
});

describe('.dialog', () => {
  it('hosts any renderer in the dialog, handed the row context', () => {
    const schema = f.schema({
      note: f.string('hi').dialog(({ value, setValue }) => (
        <button type="button" onClick={() => setValue(`${value}!`)}>
          shout
        </button>
      )),
    });
    renderWithIcons(<Panel schema={schema} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Note' }));
    fireEvent.click(screen.getByRole('button', { name: 'shout' }));
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getByTestId('config').textContent).toBe(JSON.stringify({ note: 'hi!' }));
  });

  it('takes a summary of its own', () => {
    const summary = vi.fn((v: unknown) => `${(v as number[]).length} points`);
    const schema = f.schema({ pts: f.custom('points', [1, 2, 3]).dialog(() => null, { summary }) });
    renderWithIcons(<Panel schema={schema} />);
    expect(screen.getByRole('button', { name: 'Edit Pts' }).textContent).toContain('3 points');
  });

  it('opens from a words leaf too, which otherwise draws no control', () => {
    const schema = f.schema({ note: f.label('Read me').dialog(() => <p>the body</p>) });
    renderWithIcons(<Panel schema={schema} />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit Read me' }));
    expect(screen.getByText('the body')).toBeTruthy();
  });

  it('gives way to a later .render, and takes over from an earlier one', () => {
    const schema = f.schema({
      a: f
        .string('x')
        .dialog(() => null)
        .render(() => <span>row a</span>),
      b: f
        .string('y')
        .render(() => <span>row b</span>)
        .dialog(() => null),
    });
    renderWithIcons(<Panel schema={schema} />);
    expect(screen.getByText('row a')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Edit A' })).toBeNull();
    expect(screen.queryByText('row b')).toBeNull();
    expect(screen.getByRole('button', { name: 'Edit B' })).toBeTruthy();
  });
});

describe('summarizeValue', () => {
  it('joins lists and names emptiness', () => {
    expect(summarizeValue(['a', 'b'])).toBe('a, b');
    expect(summarizeValue([])).toBe('None');
    expect(summarizeValue('')).toBe('None');
    expect(summarizeValue(3)).toBe('3');
    expect(summarizeValue({ a: 1 })).toBe('{"a":1}');
  });

  it('writes a bigint inside an object or a list as its digits', () => {
    expect(summarizeValue({ bytes: 9007199254740993n })).toBe('{"bytes":"9007199254740993"}');
    expect(summarizeValue([{ bytes: 2n }])).toBe('{"bytes":"2"}');
  });
});

describe('summarizeLeaf', () => {
  const deg = { scale: Math.PI / 180, places: 0, suffix: '°' };
  const angle = { kind: 'number', name: 'Angle', description: '', default: 0, unit: deg } as const;
  const plain = { kind: 'number', name: 'Count', description: '', default: 0 } as const;

  it('writes a number with a unit as its field shows it', () => {
    expect(summarizeLeaf(angle, Math.PI)).toBe('180°');
    expect(summarizeLeaf(plain, 3)).toBe('3');
  });

  it('writes a number with a suffix as its field shows it', () => {
    expect(summarizeLeaf({ ...plain, unit: { scale: 1, suffix: 'px' } }, 12)).toBe('12px');
  });

  it('writes a typed number with a unit at every place its field shows', () => {
    expect(summarizeLeaf({ ...plain, unit: { scale: 1, suffix: 'mm' } }, 1.234)).toBe('1.234mm');
  });

  it("writes a number through its display, and infinity as its endless end's word", () => {
    const budget = { ...plain, display: compact() } as const;
    expect(summarizeLeaf(budget, 2_000_000)).toBe('2.00M');
    const timeout = { ...plain, max: 5000, endless: 'max', infinity: 'never' } as const;
    expect(summarizeLeaf(timeout, Infinity)).toBe('never');
    expect(summarizeLeaf(timeout, 250)).toBe('250');
  });

  it("writes an object's fields that have a unit so, and leaves the rest", () => {
    const arc = {
      kind: 'object',
      name: 'Arc',
      description: '',
      default: {},
      children: { sweep: angle, shape: { name: 'Shape', members: { turn: angle } }, count: plain },
    } as const;
    expect(summarizeLeaf(arc, { sweep: Math.PI / 2, turn: Math.PI, count: 2 })).toBe(
      '{"sweep":"90°","turn":"180°","count":2}',
    );
  });

  it("writes the entries of a list and a map by the item's unit, and a union by its variant's", () => {
    const stops = {
      kind: 'list',
      name: 'Stops',
      description: '',
      default: [],
      item: angle,
    } as const;
    expect(summarizeLeaf(stops, [0, Math.PI / 2])).toBe('0°, 90°');
    const named = {
      kind: 'map',
      name: 'Named',
      description: '',
      default: {},
      item: angle,
    } as const;
    expect(summarizeLeaf(named, { half: Math.PI })).toBe('{"half":"180°"}');
    const shape = {
      kind: 'union',
      name: 'Shape',
      description: '',
      default: {},
      tag: 'type',
      variants: {
        arc: {
          kind: 'object',
          name: 'Arc',
          description: '',
          default: {},
          children: { sweep: angle },
        },
      },
    } as const;
    expect(summarizeLeaf(shape, { type: 'arc', sweep: Math.PI })).toBe(
      '{"type":"arc","sweep":"180°"}',
    );
  });

  it('writes a list of objects entry by entry', () => {
    const arcs = {
      kind: 'list',
      name: 'Arcs',
      description: '',
      default: [],
      item: {
        kind: 'object',
        name: 'Arc',
        description: '',
        default: {},
        children: { sweep: angle },
      },
    } as const;
    expect(summarizeLeaf(arcs, [{ sweep: Math.PI }])).toBe('{"sweep":"180°"}');
  });
});

describe('an auto .dialog row', () => {
  const draw = (quote: boolean) => {
    const leaf = f
      .number(12)
      .auto(() => 18)
      .dialog(({ value }) => <output>{String(value)}</output>);
    return renderWithIcons(
      <ControlPanel
        schema={resolveConfigSchema(f.schema({ gap: quote ? leaf.quote() : leaf }))}
        config={{ gap: 12 }}
        auto={new Set(['gap'])}
        setConfig={() => {}}
      />,
    );
  };

  it('quotes the value in effect beside the word where its leaf says .quote(), as a compound row does', () => {
    const quoted = draw(true);
    expect(quoted.container.textContent).toContain('auto · 18');
    quoted.unmount();
    const plain = draw(false);
    expect(plain.container.textContent).not.toContain('auto · ');
    expect(screen.getByText('auto')).toBeInTheDocument();
  });
});

describe('a .dialog body that unpins its leaf', () => {
  const draw = () => {
    const leaf = f
      .number(12)
      .auto(() => 18)
      .dialog(({ auto, setAuto }) => (
        <button type="button" onClick={() => setAuto(!auto)}>
          {auto ? 'pin' : 'unpin'}
        </button>
      ));
    return renderWithIcons(
      <ControlPanel
        schema={resolveConfigSchema(f.schema({ gap: leaf }))}
        config={{ gap: 12 }}
        setConfig={() => {}}
      />,
    );
  };

  it('drafts the choice: Cancel drops it, and Done makes it', () => {
    const { container } = draw();
    fireEvent.click(screen.getByRole('button', { name: 'Edit Gap' }));
    fireEvent.click(screen.getByRole('button', { name: 'unpin' }));
    expect(screen.getByRole('button', { name: 'pin' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(container.textContent).not.toContain('auto');
    fireEvent.click(screen.getByRole('button', { name: 'Edit Gap' }));
    fireEvent.click(screen.getByRole('button', { name: 'unpin' }));
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(container.textContent).toContain('auto');
  });
});
