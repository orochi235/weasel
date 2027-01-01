import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { useState } from 'react';
import type { PrefGroup, PrefLinearUnit, PrefNumber } from '@weasel-js/prefs';
import { ATTR_RENDERERS } from './attrRenderers';
import { loneLeafContext } from '@weasel-js/ui/components/PrefsSource';
import { PrefSchemaEditor } from '../PrefSchemaEditor';
import { asset, Live as LiveAssets, pickRow, tool } from '../assets/AssetEditor.fixture';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

afterEach(cleanup);

interface Seen { unit?: PrefLinearUnit }

function Unit({ seen, start }: { seen: Seen; start?: PrefLinearUnit }) {
  const [value, setValue] = useState<PrefLinearUnit | undefined>(start);
  seen.unit = value;
  return <>{ATTR_RENDERERS['schema-unit'](
    loneLeafContext('unit', { kind: 'schema-unit', name: 'Unit', description: '', default: undefined }, value, (v) => setValue(v as PrefLinearUnit | undefined)),
  )}</>;
}

const box = (name: string) => screen.getByRole('textbox', { name });
const type = (name: string, text: string) => fireEvent.change(box(name), { target: { value: text } });
/** A number is taken when its field is left. */
const enter = (name: string, text: string) => {
  type(name, text);
  fireEvent.blur(box(name));
};

describe('the unit attribute', () => {
  it('is several controls, which a label may not wrap', () => {
    expect(ATTR_RENDERERS['schema-unit'].group).toBe(true);
  });

  it('makes a unit of a suffix typed where there was none, at a scale of 1', () => {
    const seen: Seen = {};
    renderWithIcons(<Unit seen={seen} />);
    expect(box('Unit scale')).toHaveValue('1');
    type('Unit suffix', '°');
    expect(seen.unit).toEqual({ suffix: '°', scale: 1 });
  });

  it('takes a scale, an offset, and a count of places when each field is left', () => {
    const seen: Seen = {};
    renderWithIcons(<Unit seen={seen} start={{ suffix: '°C', scale: 1 }} />);
    enter('Unit scale', '0.5');
    enter('Unit offset', '273.15');
    enter('Unit places', '1');
    expect(seen.unit).toEqual({ suffix: '°C', scale: 0.5, offset: 273.15, places: 1 });
  });

  it('refuses a scale of zero, text that is no number, and places that are no whole count up to 100', () => {
    const seen: Seen = {};
    const start = { suffix: 'cm', scale: 10 };
    renderWithIcons(<Unit seen={seen} start={start} />);
    enter('Unit scale', '0');
    expect(box('Unit scale')).toHaveValue('10');
    enter('Unit scale', 'ten');
    enter('Unit places', '1.5');
    enter('Unit places', '-1');
    enter('Unit places', '101');
    expect(box('Unit places')).toHaveValue('');
    expect(seen.unit).toEqual(start);
  });

  it('removes the unit once nothing of it is left: no suffix, a scale of 1, nothing else', () => {
    const seen: Seen = {};
    renderWithIcons(<Unit seen={seen} start={{ suffix: 'cm', scale: 10, offset: 2, places: 1 }} />);
    enter('Unit offset', '');
    enter('Unit places', '');
    expect(seen.unit).toEqual({ suffix: 'cm', scale: 10 });
    enter('Unit scale', '');
    expect(seen.unit).toEqual({ suffix: 'cm', scale: 1 });
    type('Unit suffix', '');
    expect(seen.unit).toBeUndefined();
  });

  it('adds a suffix to accept, as a bare scale until it has an offset, and removes it', () => {
    const seen: Seen = {};
    renderWithIcons(<Unit seen={seen} start={{ suffix: 'cm', scale: 10 }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add accepted suffix' }));
    type('Accepted suffix 1', 'mm');
    enter('Accepted suffix 1 scale', '0.1');
    expect(seen.unit).toEqual({ suffix: 'cm', scale: 10, accepts: { mm: 0.1 } });
    enter('Accepted suffix 1 offset', '3');
    expect(seen.unit?.accepts).toEqual({ mm: { factor: 0.1, offset: 3 } });
    fireEvent.click(screen.getByRole('button', { name: 'Remove accepted suffix 1' }));
    expect(seen.unit).toEqual({ suffix: 'cm', scale: 10 });
  });

  it('keeps the accepted suffixes in order as one is renamed, and refuses a name another holds', () => {
    const seen: Seen = {};
    renderWithIcons(<Unit seen={seen} start={{ scale: 10, accepts: { mm: 0.1, m: 100 } }} />);
    type('Accepted suffix 1', 'mil');
    expect(Object.keys(seen.unit!.accepts!)).toEqual(['mil', 'm']);
    type('Accepted suffix 1', 'm');
    expect(seen.unit!.accepts).toEqual({ mil: 0.1, m: 100 });
  });

  it('lets a suffix be typed through a name another holds, writing it only once it is its own', () => {
    const seen: Seen = {};
    renderWithIcons(<Unit seen={seen} start={{ scale: 10, accepts: { m: 100 } }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add accepted suffix' }));
    type('Accepted suffix 2', 'm');
    expect(box('Accepted suffix 2')).toHaveValue('m');
    expect(box('Accepted suffix 2')).toHaveAttribute('aria-invalid', 'true');
    expect(seen.unit).toEqual({ scale: 10, accepts: { m: 100 } });
    type('Accepted suffix 2', 'mm');
    expect(box('Accepted suffix 2')).not.toHaveAttribute('aria-invalid');
    expect(seen.unit).toEqual({ scale: 10, accepts: { m: 100, mm: 1 } });
  });

  it('refuses an accepted suffix that starts with a digit, which a typed number would end in', () => {
    const seen: Seen = {};
    renderWithIcons(<Unit seen={seen} start={{ scale: 10, accepts: { mm: 0.1, m: 100 } }} />);
    type('Accepted suffix 2', '2');
    type('Accepted suffix 2', '2x');
    expect(seen.unit).toEqual({ scale: 10, accepts: { mm: 0.1, m: 100 } });
    expect(box('Accepted suffix 2')).toHaveValue('m');
    type('Accepted suffix 2', 'm2');
    expect(Object.keys(seen.unit!.accepts!)).toEqual(['mm', 'm2']);
  });

  it('stores a suffix as a typed number is read, without the spaces around it, and keeps those inside', () => {
    const seen: Seen = {};
    renderWithIcons(<Unit seen={seen} start={{ suffix: 'in', scale: 1, accepts: { mm: 0.1 } }} />);
    for (const [name, stored] of [['Unit suffix', () => seen.unit!.suffix], ['Accepted suffix 1', () => Object.keys(seen.unit!.accepts!)[0]]] as const) {
      type(name, 'fl ');
      expect(box(name)).toHaveValue('fl ');
      expect(stored()).toBe('fl');
      type(name, 'fl oz ');
      expect(stored()).toBe('fl oz');
      fireEvent.blur(box(name));
      expect(box(name)).toHaveValue('fl oz');
      type(name, name);
    }
  });

  it('refuses a name another row holds with spaces around it', () => {
    const seen: Seen = {};
    renderWithIcons(<Unit seen={seen} start={{ scale: 10, accepts: { mm: 0.1, cm: 1 } }} />);
    type('Accepted suffix 1', 'cm ');
    expect(box('Accepted suffix 1')).toHaveAttribute('aria-invalid', 'true');
    expect(seen.unit!.accepts).toEqual({ mm: 0.1, cm: 1 });
  });

  it('keeps a refused name on screen while the row takes a scale, and stores it once the other row gives it up', () => {
    const seen: Seen = {};
    renderWithIcons(<Unit seen={seen} start={{ scale: 10, accepts: { mm: 0.1, cm: 1 } }} />);
    type('Accepted suffix 1', 'cm');
    enter('Accepted suffix 1 scale', '0.5');
    expect(seen.unit!.accepts).toEqual({ mm: 0.5, cm: 1 });
    expect(box('Accepted suffix 1')).toHaveValue('cm');
    expect(box('Accepted suffix 1')).toHaveAttribute('aria-invalid', 'true');
    type('Accepted suffix 2', 'm');
    expect(box('Accepted suffix 1')).not.toHaveAttribute('aria-invalid');
    expect(seen.unit!.accepts).toEqual({ cm: 0.5, m: 1 });
  });

  it('shows the display suffix’s own row as worth 1, which is how it is read, and leaves what it stores alone', () => {
    const seen: Seen = {};
    const accepts = { cm: { factor: 0.1, offset: 2 }, mm: 0.1 };
    renderWithIcons(<Unit seen={seen} start={{ suffix: 'cm', scale: 10, accepts }} />);
    expect(box('Accepted suffix 1 scale')).toHaveValue('1');
    expect(box('Accepted suffix 1 scale')).toHaveAttribute('readonly');
    expect(box('Accepted suffix 1 offset')).toHaveValue('');
    expect(box('Accepted suffix 1 offset')).toHaveAttribute('readonly');
    expect(box('Accepted suffix 1')).not.toHaveAttribute('aria-invalid');
    expect(box('Accepted suffix 2 scale')).not.toHaveAttribute('readonly');
    type('Unit suffix', 'c');
    expect(box('Accepted suffix 1 scale')).toHaveValue('0.1');
    expect(box('Accepted suffix 1 scale')).not.toHaveAttribute('readonly');
    expect(seen.unit!.accepts).toEqual(accepts);
  });
});

const START: PrefGroup = {
  name: 'Prefs',
  children: { view: { name: 'View', children: { zoom: { kind: 'number', name: 'Zoom', description: '', default: 1 } } } },
};

describe('a number pref selected in PrefSchemaEditor', () => {
  it('starts another pref’s accepted suffixes without the row left unnamed in the last one', () => {
    const number = (name: string) => ({ kind: 'number' as const, name, description: '', default: 1, unit: { scale: 10, accepts: { mm: 0.1 } } });
    const schema: PrefGroup = { name: 'Prefs', children: { view: { name: 'View', children: { gap: number('Gap'), pad: number('Pad') } } } };
    renderWithIcons(<PrefSchemaEditor schema={schema} onChange={() => {}} />);
    const pick = (key: string) => fireEvent.click(within(screen.getByRole('tree', { name: 'Schema structure' })).getByText(key));
    pick('gap');
    fireEvent.click(screen.getByRole('button', { name: 'Add accepted suffix' }));
    enter('Accepted suffix 2 scale', '5');
    expect(box('Accepted suffix 2 scale')).toHaveValue('5');
    pick('pad');
    expect(box('Accepted suffix 1')).toHaveValue('mm');
    expect(screen.queryByRole('textbox', { name: 'Accepted suffix 2' })).toBeNull();
  });

  it('leaves that row behind when an undo shows the pref at the same path in another asset', () => {
    const root: PrefGroup = { name: 'Prefs', children: { view: { name: 'View', children: {
      gap: { kind: 'number', name: 'Gap', description: '', default: 1, unit: { scale: 10, accepts: { mm: 0.1 } } },
    } } } };
    renderWithIcons(<LiveAssets start={{ assets: [{ id: 'a', label: 'First', kind: 'schema', root }, { id: 'b', label: 'Second', kind: 'schema', root }] }} />);
    fireEvent.click(asset('Second'));
    pickRow('gap');
    enter('Unit scale', '20');
    fireEvent.click(asset('First'));
    pickRow('gap');
    fireEvent.click(screen.getByRole('button', { name: 'Add accepted suffix' }));
    expect(box('Accepted suffix 2')).toHaveValue('');
    fireEvent.click(tool('Undo'));
    expect(asset('Second')).toHaveAttribute('aria-selected', 'true');
    expect(box('Accepted suffix 1')).toHaveValue('mm');
    expect(screen.queryByRole('textbox', { name: 'Accepted suffix 2' })).toBeNull();
  });

  it('takes a unit from its attributes as one step, which Undo takes back', () => {
    let latest = START;
    function Live() {
      const [schema, setSchema] = useState(START);
      latest = schema;
      return <PrefSchemaEditor schema={schema} onChange={setSchema} />;
    }
    renderWithIcons(<Live />);
    fireEvent.click(within(screen.getByRole('tree', { name: 'Schema structure' })).getByText('zoom'));
    const attributes = screen.getByRole('region', { name: 'Attributes' });
    const zoom = () => (latest.children.view as PrefGroup).children.zoom as PrefNumber;
    const suffix = within(attributes).getByRole('textbox', { name: 'Unit suffix' });
    act(() => suffix.focus());
    fireEvent.change(suffix, { target: { value: '%' } });
    // Each keystroke is the schema's at once, so the field holds nothing of its own to undo.
    fireEvent.keyDown(suffix, { key: 'z', ctrlKey: true });
    expect(zoom()).not.toHaveProperty('unit');
    fireEvent.keyDown(suffix, { key: 'z', ctrlKey: true, shiftKey: true });
    expect(zoom().unit).toEqual({ suffix: '%', scale: 1 });
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(zoom()).not.toHaveProperty('unit');
  });
});
