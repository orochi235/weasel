import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { useState } from 'react';
import type { PrefGroup, PrefLeaf, PrefValueBase } from '@weasel-js/prefs';
import type { CustomKinds } from '@weasel-js/prefs/edit';
import { PrefSchemaEditor } from './PrefSchemaEditor';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { isApplePlatform } from '@weasel-js/gestures';

declare module '@weasel-js/prefs-kernel' {
  interface PrefHostKinds {
    boxed: PrefValueBase<'boxed', string> & { frame: object };
    lookup: PrefValueBase<'lookup', string> & { source: string; hint?: string };
  }
}

const MOD = isApplePlatform() ? { metaKey: true } : { ctrlKey: true };

/** Types `value` and leaves the field, which is when a typed field commits. */
const settle = (el: HTMLElement, value: string): void => {
  fireEvent.change(el, { target: { value } });
  fireEvent.blur(el);
};

afterEach(cleanup);

const KINDS: CustomKinds = {
  lookup: {
    source: { kind: 'string', name: 'Source', description: '', default: 'tools', required: true },
    hint: { kind: 'string', name: 'Hint', description: '', default: '' },
  },
};

const START: PrefGroup = {
  name: 'Prefs',
  children: {
    view: { name: 'View', children: {
      tool: { kind: 'lookup', name: 'Tool', description: '', default: 'pen', source: 'tools', hint: 'pick one' } as PrefLeaf,
      flag: { kind: 'boolean', name: 'Flag', description: '', default: false },
    } },
  },
};

let latest: PrefGroup = START;
function Live() {
  const [schema, setSchema] = useState(START);
  latest = schema;
  return <PrefSchemaEditor schema={schema} onChange={setSchema} kinds={KINDS} />;
}

const attributes = () => within(screen.getByRole('region', { name: 'Attributes' }));
const select = (key: string) => fireEvent.click(within(screen.getByRole('tree', { name: 'Schema structure' })).getByText(key));
const leaf = (key: string) => (latest.children.view as PrefGroup).children[key] as unknown as Record<string, unknown>;

describe('PrefSchemaEditor custom kinds', () => {
  it('keeps a required attribute that is emptied, and removes an optional one', () => {
    renderWithIcons(<Live />);
    select('tool');
    settle(attributes().getByRole('textbox', { name: 'Source' }), '');
    expect(leaf('tool').source).toBe('');
    settle(attributes().getByRole('textbox', { name: 'Hint' }), '');
    expect('hint' in leaf('tool')).toBe(false);
  });

  it('gives a leaf switched to the kind its required attributes', () => {
    renderWithIcons(<Live />);
    select('flag');
    fireEvent.click(attributes().getByRole('button', { name: /^(?!About ).*Kind/ }));
    fireEvent.click(screen.getByRole('option', { name: 'lookup' }));
    expect(leaf('flag')).toMatchObject({ kind: 'lookup', source: 'tools' });
  });

  it('edits one field of an object attribute across several leaves, and leaves the fields they differ on elsewhere alone', () => {
    const field = (name: string): PrefLeaf => ({ kind: 'string', name, description: '', default: '' });
    const kinds: CustomKinds = {
      boxed: { frame: { kind: 'object', name: 'Frame', description: '', default: {}, children: { edge: field('Edge'), fill: field('Fill') } } as PrefLeaf },
    };
    const start: PrefGroup = {
      name: 'Prefs',
      children: {
        view: { name: 'View', children: {
          one: { kind: 'boxed', name: 'One', description: '', default: '', frame: { edge: 'thin', fill: 'red' } } as PrefLeaf,
          two: { kind: 'boxed', name: 'Two', description: '', default: '', frame: { edge: 'thick', fill: 'red' } } as PrefLeaf,
        } },
      },
    };
    function Both() {
      const [schema, setSchema] = useState(start);
      latest = schema;
      return <PrefSchemaEditor schema={schema} onChange={setSchema} kinds={kinds} />;
    }
    renderWithIcons(<Both />);
    select('one');
    fireEvent.click(within(screen.getByRole('tree', { name: 'Schema structure' })).getByText('two'), MOD);
    expect(attributes().getByRole('textbox', { name: 'Edge' })).toHaveValue('');
    settle(attributes().getByRole('textbox', { name: 'Fill' }), 'blue');
    expect(leaf('one').frame).toEqual({ edge: 'thin', fill: 'blue' });
    expect(leaf('two').frame).toEqual({ edge: 'thick', fill: 'blue' });
    settle(attributes().getByRole('textbox', { name: 'Edge' }), 'hair');
    expect(leaf('one').frame).toEqual({ edge: 'hair', fill: 'blue' });
    expect(leaf('two').frame).toEqual({ edge: 'hair', fill: 'blue' });
  });
});
