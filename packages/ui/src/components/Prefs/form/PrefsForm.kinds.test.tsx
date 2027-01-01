import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PrefGroup, PrefValueBase } from '@weasel-js/prefs';
import { PrefsForm, type LeafContext } from './PrefsForm';
import { renderWithIcons } from '../../../testing/withIcons';

declare module '@weasel-js/prefs-kernel' {
  interface PrefHostKinds { tag: PrefValueBase<'tag', string> }
}

afterEach(cleanup);

const flag = { kind: 'boolean', name: 'Flag', description: '', default: true } as const;

describe('PrefsForm list leaf', () => {
  const schema: PrefGroup = {
    name: 'Root',
    children: { flags: { kind: 'list', name: 'Flags', description: '', default: [false, false], item: flag } },
  };

  it('draws one control per entry, each as the item leaf, and commits the whole array', () => {
    const onChange = vi.fn();
    renderWithIcons(<PrefsForm schema={schema} values={{}} onChange={onChange} />);
    expect(screen.getAllByRole('checkbox')).toHaveLength(2);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Flag 2' }));
    expect(onChange).toHaveBeenCalledWith('flags', [false, true]);
  });

  it('adds an entry at the item default and removes one', () => {
    const onChange = vi.fn();
    renderWithIcons(<PrefsForm schema={schema} values={{ flags: [false] }} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(onChange).toHaveBeenLastCalledWith('flags', [false, true]);
    fireEvent.click(screen.getByRole('button', { name: 'Remove Flag 1' }));
    expect(onChange).toHaveBeenLastCalledWith('flags', []);
  });

  it('stops adding at maxItems and removing at minItems', () => {
    const bounded: PrefGroup = {
      name: 'Root',
      children: {
        flags: { kind: 'list', name: 'Flags', description: '', default: [true], item: flag, minItems: 1, maxItems: 1 },
      },
    };
    renderWithIcons(<PrefsForm schema={bounded} values={{}} onChange={() => {}} />);
    expect(screen.getByRole('button', { name: 'Add' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Remove Flag 1' })).toBeDisabled();
  });

  it('replaces a mixed bounded list with a valid default', () => {
    const bounded: PrefGroup = {
      name: 'Root',
      children: { flags: { kind: 'list', name: 'Flags', description: '', default: [true], item: flag, minItems: 1 } },
    };
    const onChange = vi.fn();
    renderWithIcons(<PrefsForm schema={bounded} mixed={new Set(['flags'])} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Replace all' }));
    expect(onChange).toHaveBeenCalledWith('flags', [true]);
  });

  it('keeps text fields for a list of strings', () => {
    const strings: PrefGroup = {
      name: 'Root',
      children: {
        globs: {
          kind: 'list',
          name: 'Globs',
          description: '',
          default: ['a'],
          item: { kind: 'string', name: 'Glob', description: '', default: '' },
        },
      },
    };
    const onChange = vi.fn();
    renderWithIcons(<PrefsForm schema={strings} values={{}} onChange={onChange} />);
    const glob = screen.getByRole('textbox', { name: 'Glob 1' });
    fireEvent.change(glob, { target: { value: 'b' } });
    fireEvent.blur(glob);
    expect(onChange).toHaveBeenCalledWith('globs', ['b']);
  });

  it('nests: a list of lists edits the inner entry and commits the outer array', () => {
    const grid: PrefGroup = {
      name: 'Root',
      children: {
        rows: {
          kind: 'list',
          name: 'Rows',
          description: '',
          default: [[true], [false]],
          item: { kind: 'list', name: 'Row', description: '', default: [], item: flag },
        },
      },
    };
    const onChange = vi.fn();
    renderWithIcons(<PrefsForm schema={grid} values={{}} onChange={onChange} />);
    fireEvent.click(screen.getAllByRole('checkbox')[1]!);
    expect(onChange).toHaveBeenCalledWith('rows', [[true], [true]]);
  });

  it("hands an entry of an app-defined kind to that kind's renderer", () => {
    const tags: PrefGroup = {
      name: 'Root',
      children: {
        tags: {
          kind: 'list',
          name: 'Tags',
          description: '',
          default: ['x', 'y'],
          item: { kind: 'tag', name: 'Tag', description: '', default: '' },
        },
      },
    };
    const paths = new Set<string>();
    const tag = (ctx: LeafContext) => {
      paths.add(ctx.path);
      return <button type="button" onClick={() => ctx.setValue('z')}>{`tag ${String(ctx.value)}`}</button>;
    };
    const onChange = vi.fn();
    renderWithIcons(<PrefsForm schema={tags} values={{}} onChange={onChange} renderers={{ tag }} />);
    expect([...paths]).toEqual(['tags.0', 'tags.1']);
    fireEvent.click(screen.getByRole('button', { name: 'tag y' }));
    expect(onChange).toHaveBeenCalledWith('tags', ['x', 'z']);
  });
});

describe('PrefsForm object leaf', () => {
  it("hands a field of an app-defined kind to that kind's renderer", () => {
    const schema: PrefGroup = {
      name: 'Root',
      children: {
        box: {
          kind: 'object',
          name: 'Box',
          description: '',
          default: { tag: 'x' },
          children: { tag: { kind: 'tag', name: 'Tag', description: '', default: '' } },
        },
      },
    };
    renderWithIcons(
      <PrefsForm
        schema={schema}
        values={{}}
        onChange={() => {}}
        renderers={{ tag: (ctx) => <span>{`tag ${String(ctx.value)}`}</span> }}
      />,
    );
    expect(screen.getByText('tag x')).toBeInTheDocument();
  });
});

describe('PrefsForm action leaf', () => {
  const schemaWith = (run: () => void | Promise<void>, label?: string): PrefGroup => ({
    name: 'Root',
    children: {
      wipe: { kind: 'action', name: 'Wipe cache', description: '', default: undefined, run, ...(label ? { label } : {}) },
    },
  });

  it("draws a button that calls run with the leaf's path, and writes no value", () => {
    const run = vi.fn();
    const onChange = vi.fn();
    renderWithIcons(<PrefsForm schema={schemaWith(run, 'Wipe')} values={{}} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Wipe' }));
    expect(run).toHaveBeenCalledWith(expect.objectContaining({ path: 'wipe' }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("tells run the form's reader and writer", () => {
    const schema: PrefGroup = {
      name: 'Root',
      children: {
        count: { kind: 'number', name: 'Count', description: '', default: 3 },
        bump: {
          kind: 'action', name: 'Bump', description: '', default: undefined,
          run: ({ read, write }) => {
            if (!read) throw new Error('expected form values');
            write('count', (read('count') as number) + 1);
          },
        },
      },
    };
    const onChange = vi.fn();
    renderWithIcons(<PrefsForm schema={schema} values={{ count: 5 }} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Bump' }));
    expect(onChange).toHaveBeenCalledWith('count', 6);
  });

  it('is disabled while the promise run returned is pending', async () => {
    let finish!: () => void;
    const run = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    renderWithIcons(<PrefsForm schema={schemaWith(run)} values={{}} onChange={() => {}} />);
    const button = screen.getByRole('button', { name: 'Wipe cache' });
    fireEvent.click(button);
    expect(button).toBeDisabled();
    await act(async () => {
      finish();
    });
    expect(button).not.toBeDisabled();
  });
});

describe('PrefsForm map leaf', () => {
  const schema: PrefGroup = {
    name: 'Root',
    children: { on: { kind: 'map', name: 'On', description: '', default: { left: false, right: false }, item: flag } },
  };

  it('draws a key and the item\'s control per entry, and commits the whole record', () => {
    const onChange = vi.fn();
    renderWithIcons(<PrefsForm schema={schema} values={{}} onChange={onChange} />);
    expect(screen.getAllByRole('textbox').map((el) => (el as HTMLInputElement).value)).toEqual(['left', 'right']);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Flag right' }));
    expect(onChange).toHaveBeenCalledWith('on', { left: false, right: true });
  });

  it('keeps a new entry\'s row while it has no key, and writes it once it has one', () => {
    const onChange = vi.fn();
    renderWithIcons(<PrefsForm schema={schema} values={{}} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(onChange).toHaveBeenLastCalledWith('on', { left: false, right: false });
    expect(screen.getAllByRole('textbox')).toHaveLength(3);
    fireEvent.change(screen.getAllByRole('textbox')[2]!, { target: { value: 'top' } });
    expect(onChange).toHaveBeenLastCalledWith('on', { left: false, right: false, top: true });
  });

  it('renames a key in place and removes an entry', () => {
    const onChange = vi.fn();
    function Owner() {
      const [values, setValues] = useState<Record<string, unknown>>({});
      return <PrefsForm schema={schema} values={values} onChange={(path, value) => { onChange(path, value); setValues({ [path]: value }); }} />;
    }
    renderWithIcons(<Owner />);
    fireEvent.change(screen.getAllByRole('textbox')[0]!, { target: { value: 'port' } });
    expect(onChange).toHaveBeenLastCalledWith('on', { port: false, right: false });
    fireEvent.click(screen.getByRole('button', { name: 'Remove Flag 2' }));
    expect(onChange).toHaveBeenLastCalledWith('on', { port: false });
  });
});

describe('PrefsForm union leaf', () => {
  const schema: PrefGroup = {
    name: 'Root',
    children: {
      shape: {
        kind: 'union',
        name: 'Shape',
        description: '',
        tag: 'type',
        default: { type: 'circle', filled: true },
        variants: {
          circle: { kind: 'object', name: 'Circle', description: '', default: { filled: true }, children: { filled: { ...flag, name: 'Filled' } } },
          box: { kind: 'object', name: 'Box', description: '', default: { square: false }, children: { square: { ...flag, name: 'Square' } } },
        },
      },
    },
  };

  it('draws the fields of the variant its value is, and keeps the tag on an edit', () => {
    const onChange = vi.fn();
    renderWithIcons(<PrefsForm schema={schema} values={{ shape: { type: 'box', square: false } }} onChange={onChange} />);
    expect(screen.queryByRole('checkbox', { name: 'Filled' })).toBeNull();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Square' }));
    expect(onChange).toHaveBeenCalledWith('shape', { type: 'box', square: true });
  });

  it('offers only its variants, no entry that clears it', () => {
    const { container } = renderWithIcons(<PrefsForm schema={schema} values={{ shape: { type: 'box', square: false } }} onChange={() => {}} />);
    const options = [...container.querySelectorAll('select option')].map((o) => o.textContent);
    expect(options.filter((o) => o?.trim())).toEqual(['Circle', 'Box']);
  });

  it('draws a value whose tag names no variant as the union\'s default, and an edit writes over that default', () => {
    const onChange = vi.fn();
    renderWithIcons(<PrefsForm schema={schema} values={{ shape: { type: 'star', points: 5 } }} onChange={onChange} />);
    expect(screen.getByRole('checkbox', { name: 'Filled' })).toBeChecked();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Filled' }));
    expect(onChange).toHaveBeenLastCalledWith('shape', { type: 'circle', filled: false });
  });
});

describe('PrefsForm alias leaf', () => {
  const schema: PrefGroup = {
    name: 'Root',
    children: {
      view: { name: 'View', children: { grid: { kind: 'boolean', name: 'Show grid', description: '', default: false, auto: {} } } },
      play: {
        name: 'Play',
        children: {
          grid: { kind: 'alias', name: '', description: '', default: undefined, of: 'view.grid' },
          named: { kind: 'alias', name: 'Grid while playing', description: '', default: undefined, of: 'view.grid' },
          lost: { kind: 'alias', name: 'Lost', description: '', default: undefined, of: 'view.gone' },
        },
      },
    },
  };

  it('draws the target\'s control a second time, under the target\'s name or its own', () => {
    renderWithIcons(<PrefsForm schema={schema} values={{ view: { grid: true } }} onChange={() => {}} />);
    const boxes = screen.getAllByRole('checkbox', { name: 'Show grid' });
    expect(boxes).toHaveLength(2);
    for (const box of boxes) expect(box).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Grid while playing' })).toBeChecked();
  });

  it('writes the target\'s value from the alias\'s row', () => {
    const onChange = vi.fn();
    renderWithIcons(<PrefsForm schema={schema} values={{}} onChange={onChange} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Grid while playing' }));
    expect(onChange).toHaveBeenCalledWith('view.grid', true);
  });

  it('marks the row with its own place in the schema, which is what a selection names', () => {
    const { container } = renderWithIcons(<PrefsForm schema={schema} values={{}} onChange={() => {}} selected={['play.named']} onSelect={() => {}} />);
    expect(container.querySelector('[data-pref-path="play.named"]')).toContainElement(screen.getByRole('checkbox', { name: 'Grid while playing' }));
  });

  it('says so in place where an alias names no pref', () => {
    renderWithIcons(<PrefsForm schema={schema} values={{}} onChange={() => {}} />);
    expect(screen.getByText('(alias: no pref at view.gone)')).toBeInTheDocument();
  });

  it('toggles auto at the target from the alias\'s row', () => {
    const onAutoChange = vi.fn();
    const canInherit = vi.fn(() => true);
    renderWithIcons(<PrefsForm schema={schema} values={{}} onChange={() => {}} auto={new Set()} onAutoChange={onAutoChange} canInherit={canInherit} />);
    fireEvent.click(screen.getByRole('button', { name: 'Pin Grid while playing' }));
    expect(onAutoChange.mock.calls).toEqual([['view.grid', true]]);
    expect(canInherit).toHaveBeenCalledWith('view.grid');
    expect(canInherit).not.toHaveBeenCalledWith('play.named');
  });
});
