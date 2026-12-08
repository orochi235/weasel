import { cleanup, fireEvent, screen } from '@testing-library/react';
import type { PrefMap } from '@weasel-js/prefs';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { MapEditor } from './MapEditor';
import { renderWithIcons } from '../../testing/withIcons';

afterEach(cleanup);

const PREF: PrefMap = {
  kind: 'map', name: 'Points', description: '', default: {},
  item: { kind: 'object', name: 'Point', description: '', default: { x: 0 }, children: { x: { kind: 'number', name: 'X', description: '', default: 0 } } },
} as PrefMap;

/** An owner that stores a copy of what it is given, as a store that clones on write does. */
function Cloning() {
  const [value, setValue] = useState<Record<string, unknown>>({ a: { x: 1 } });
  return <MapEditor pref={PREF} value={value} onChange={(next) => setValue(structuredClone(next))} renderValue={(_, __, name) => <span>{name}</span>} />;
}

describe('MapEditor', () => {
  it('keeps a just-added row when its owner echoes an equal copy of the record', () => {
    renderWithIcons(<Cloning />);
    expect(screen.getAllByRole('textbox', { name: /key$/ })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: /^Add/ }));
    expect(screen.getAllByRole('textbox', { name: /key$/ })).toHaveLength(2);
  });

  it('holds back a key starting with $, which a stored split value uses', () => {
    const written: Record<string, unknown>[] = [];
    renderWithIcons(<MapEditor pref={PREF} value={{ a: { x: 1 } }} onChange={(next) => written.push(next)} renderValue={(_, __, name) => <span>{name}</span>} />);
    fireEvent.change(screen.getByRole('textbox', { name: /key$/ }), { target: { value: '$by' } });
    expect(written.at(-1)).toEqual({});
    expect(screen.getByRole('textbox', { name: /key$/ })).toHaveValue('$by');
  });
});
