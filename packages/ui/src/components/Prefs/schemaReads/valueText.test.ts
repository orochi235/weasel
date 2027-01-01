import type { PrefBoolean, PrefEnum, PrefList, PrefNumber, PrefObject } from '@weasel-js/prefs';
import { expect, it } from 'vitest';
import { summarizeLeaf, valueText } from './valueText';

const angle: PrefNumber = {
  kind: 'number', name: 'Angle', description: '', default: 0,
  unit: { suffix: '°', scale: Math.PI / 180 },
};

it('uses declared dotted fields for entry names and object summary units', () => {
  const item: PrefObject = {
    kind: 'object', name: 'Nib', description: '', default: {},
    children: {
      'meta.name': { kind: 'string', name: 'Name', description: '', default: '' },
      'nib.angle': angle,
    },
  };
  const list: PrefList = { kind: 'list', name: 'Nibs', description: '', default: [], item };
  const value = { meta: { name: 'Front' }, nib: { angle: Math.PI / 2, width: 4 } };
  expect(summarizeLeaf(list, [value])).toBe('Front');
  expect(summarizeLeaf(item, value)).toEqual(expect.stringMatching(/"angle":"90\s*°","width":4/));
  expect(summarizeLeaf(item, { nib: { width: 4 } })).toBe('{"nib":{"width":4}}');
});

it('formats encoded enums, booleans, and numbers as their controls show them', () => {
  const orientation: PrefEnum = {
    kind: 'enum', name: 'Orientation', description: '', default: 'vertical',
    options: [{ value: 'vertical', label: 'Vertical' }],
    encoding: { read: (held) => held === 'v' ? 'vertical' : undefined, write: () => 'v' },
  };
  const italic: PrefBoolean = {
    kind: 'boolean', name: 'Italic', description: '', default: false,
    encoding: { read: (held) => held === 'italic', write: (on) => on ? 'italic' : undefined },
  };
  const encodedAngle: PrefNumber = {
    ...angle, encoding: { read: (held) => held === 'quarter' ? Math.PI / 2 : undefined, write: () => 'quarter' },
  };
  expect(valueText(orientation, 'v')).toBe('Vertical');
  expect(valueText(italic, 'italic')).toBe('on');
  expect(valueText(encodedAngle, 'quarter')).toMatch(/^90\s*°$/);
});

it('has no text for an enum missing its options', () => {
  expect(valueText({ kind: 'enum', name: 'Orientation', description: '', default: 'v' } as unknown as PrefEnum, 'v')).toBeUndefined();
});
