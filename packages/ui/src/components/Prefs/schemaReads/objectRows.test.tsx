import { isValidElement, type ReactElement, type ReactNode } from 'react';
import type { PrefObject } from '@weasel-js/prefs';
import { expect, it } from 'vitest';
import { BarItem } from '../../Bar/line/barParts';
import { objectRows, type ObjectLeafParts } from './objectRows';

const flag = (name: string) => ({ kind: 'boolean', name, description: '', default: false }) as const;

it('names a run in a bar section by its section path, so two sections sharing a key under different parents stay apart', () => {
  const children: PrefObject['children'] = {
    strip: {
      name: 'Strip', as: 'bar',
      members: {
        a: { name: 'A', members: { x: { name: 'X', members: { bold: flag('Bold') } } } },
        b: { name: 'B', members: { x: { name: 'X', members: { caps: flag('Caps') } } } },
      },
    },
  };
  const parts: ObjectLeafParts<string> = {
    path: 'text',
    cell: (key) => `text.${key}`,
    rows: () => [],
    barCells: (cells) => cells.map((path) => ({ kind: 'cell', path, content: path })),
    frame: () => [],
  };
  const [bar] = objectRows(children, parts) as ReactElement<{ children: ReactNode[] }>[];
  const nodes = bar!.props.children.filter(isValidElement) as ReactElement<{ in?: string }>[];
  const keys = nodes.map((n) => n.key);
  expect(new Set(keys).size).toBe(keys.length);
  const containers = nodes.filter((n) => n.type === BarItem).map((n) => n.props.in);
  expect(containers).toEqual(['text.#strip.#a.#x', 'text.#strip.#b.#x']);
});

it('draws the field a section marks heading in its frame’s heading, not its rows, where the surface offers it', () => {
  const children: PrefObject['children'] = {
    look: { name: 'Look', members: { on: { ...flag('On'), heading: true }, bold: flag('Bold') } },
  };
  const framed: Array<{ inner: ReactNode[]; control?: ReactNode }> = [];
  const parts = (heading?: ObjectLeafParts<string>['heading']): ObjectLeafParts<string> => ({
    path: 'text',
    cell: (key) => key,
    rows: (cells) => [...cells],
    barCells: () => [],
    ...(heading ? { heading } : {}),
    frame: (_key, _section, inner, at) => {
      framed.push({ inner, control: at.control });
      return inner;
    },
  });
  objectRows(children, parts((key, leaf, section) => `${key}:${leaf.name}:${section.name}`));
  objectRows(children, parts());
  expect(framed).toEqual([
    { inner: ['bold'], control: 'on:On:Look' },
    { inner: ['on', 'bold'], control: undefined },
  ]);
});

it('keys a run of tabs by its first tab, drawn or not, so a tab that empties keeps the strip', () => {
  const tab = (key: string) => ({ name: key, as: 'tab', members: { [key]: flag(key) } }) as const;
  const children: PrefObject['children'] = { one: tab('a'), two: tab('b') };
  const keyWith = (empty: string) => {
    const parts: ObjectLeafParts<string> = {
      path: 'text',
      cell: (key) => key,
      rows: (cells) => cells.filter((key) => key !== empty),
      barCells: () => [],
      frame: () => [],
    };
    return (objectRows(children, parts) as ReactElement[]).map((n) => n.key);
  };
  expect(keyWith('a')).toEqual(keyWith(''));
});
