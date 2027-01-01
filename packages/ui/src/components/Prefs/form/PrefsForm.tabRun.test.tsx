import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import type { PrefGroup, PrefLeaf, PrefSection } from '@weasel-js/prefs';
import { afterEach, describe, expect, it } from 'vitest';
import { renderWithIcons } from '../../../testing/withIcons';
import { PrefsBar } from '../../PrefsBar/PrefsBar';
import { PrefsForm } from './PrefsForm';

afterEach(cleanup);

const flag = (name: string, more: Partial<PrefLeaf> = {}): PrefLeaf =>
  ({ kind: 'boolean', name, description: '', default: false, ...more }) as PrefLeaf;
const map: PrefLeaf = { kind: 'map', name: 'Sizes', description: '', default: {}, item: { kind: 'number', name: 'Size', description: '', default: 1 } } as PrefLeaf;

const tabs: PrefGroup['children'] = {
  a: { name: 'Ay', as: 'tab', showIf: { path: 'on' }, children: { x: flag('Ay row') } },
  b: { name: 'Bee', as: 'tab', children: { sizes: map } },
  c: { name: 'Sea', as: 'tab', children: { x: flag('Sea row') } },
};
const on = flag('On', { default: true });

/** Presses Bee, adds a blank row to its map, and expects both to survive `hide` and `show`. */
function keepsBee(hide: () => void, show: () => void): void {
  const bee = () => screen.getByRole('tab', { name: 'Bee' });
  fireEvent.click(bee());
  fireEvent.click(within(screen.getByRole('tabpanel')).getByRole('button', { name: /^Add/ }));
  for (const step of [hide, show]) {
    step();
    expect(bee()).toHaveAttribute('aria-selected', 'true');
    expect(within(screen.getByRole('tabpanel')).getAllByRole('textbox', { name: /key$/ })).toHaveLength(1);
  }
}

describe('the open tab stays, with its drafts, while a condition hides the first tab and shows it again', () => {
  const strip = (children: PrefGroup['children']): PrefGroup => ({ name: 'Root', children: { on, ...children } });
  const object = (members: Record<string, PrefSection>): PrefLeaf => ({ kind: 'object', name: 'Box', description: '', default: {}, children: members }) as PrefLeaf;
  const sections: Record<string, PrefSection> = {
    a: { name: 'Ay', as: 'tab', showIf: { path: 'on' }, members: { ax: flag('Ay row') } },
    b: { name: 'Bee', as: 'tab', members: { sizes: map } },
    c: { name: 'Sea', as: 'tab', members: { cx: flag('Sea row') } },
  };

  it.each([
    ['at the root', strip(tabs), 'list'],
    ['on a rail page', strip({ page: { name: 'Page', as: 'page', children: tabs } }), 'rail'],
    ['in a fragment in a section', strip({ s: { name: 'Section', as: 'section', children: { f: { name: 'F', as: 'fragment', children: tabs } } } }), 'list'],
    ['in an object leaf', strip({ box: object(sections) }), 'list'],
    ['in a dotted object field', strip({ box: { ...object(sections), children: { 'nib.shape': object(sections) } } }), 'list'],
    ['in a dotted map entry', strip({ boxes: { kind: 'map', name: 'Boxes', description: '', default: { 'build.local': {} }, item: object(sections) } as PrefLeaf }), 'list'],
    ['in a section of an object leaf', strip({ box: object({ look: { name: 'Look', members: sections } }) }), 'list'],
    ['in a field with a dotted key', strip({ box: {
      kind: 'object', name: 'Outer', description: '', default: { nib: { shape: {} } }, children: { 'nib.shape': object(sections) },
    } as PrefLeaf }), 'list'],
    ['in a map entry with a dotted key', strip({ boxes: {
      kind: 'map', name: 'Boxes', description: '', default: { 'build.local': {} }, item: object(sections),
    } as PrefLeaf }), 'list'],
    ['in an entry of a list', strip({ boxes: { kind: 'list', name: 'Boxes', description: '', default: [{}], item: object(sections) } as PrefLeaf }), 'list'],
    ['in a variant of a union', strip({ shape: { kind: 'union', name: 'Shape', description: '', tag: 'type', default: { type: 'box' }, variants: { box: object(sections) } } as PrefLeaf }), 'list'],
  ] as const)('%s', (_, schema, layout) => {
    const form = (shown: boolean) => (
      <PrefsForm schema={schema} layout={layout} values={{ on: shown }} onChange={() => {}} {...(layout === 'rail' ? { defaultSection: 'page' } : {})} />
    );
    const { rerender } = renderWithIcons(form(true));
    keepsBee(() => rerender(form(false)), () => rerender(form(true)));
  });

  it('in a popover of a bar', () => {
    const schema: PrefGroup = { name: 'Bar', as: 'bar', children: { on, more: { name: 'More', as: 'panel', children: tabs } } };
    const bar = (shown: boolean) => <PrefsBar schema={schema} values={{ on: shown }} />;
    const { rerender } = renderWithIcons(bar(true));
    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    keepsBee(() => rerender(bar(false)), () => rerender(bar(true)));
  });
});

it('keys the strip by the variant a union holds, where another variant has a field of the same key with other tabs', () => {
  const object = (members: Record<string, PrefSection>): PrefLeaf => ({ kind: 'object', name: 'Box', description: '', default: {}, children: members }) as PrefLeaf;
  const ay: PrefSection = { name: 'Ay', as: 'tab', showIf: { path: 'on' }, members: { ax: flag('Ay row') } };
  const bee: PrefSection = { name: 'Bee', as: 'tab', members: { sizes: map } };
  const sea: PrefSection = { name: 'Sea', as: 'tab', members: { cx: flag('Sea row') } };
  const shape = {
    kind: 'union', name: 'Shape', description: '', tag: 'type', default: { type: 'plain' },
    variants: {
      plain: { kind: 'object', name: 'Plain', description: '', default: {}, children: { box: object({ b: bee, c: sea }) } },
      framed: { kind: 'object', name: 'Framed', description: '', default: {}, children: { box: object({ a: ay, b: bee, c: sea }) } },
    },
  } as PrefLeaf;
  const schema: PrefGroup = { name: 'Root', children: { on, shape } };
  const form = (shown: boolean) => <PrefsForm schema={schema} layout="list" values={{ on: shown, shape: { type: 'framed', box: {} } }} onChange={() => {}} />;
  const { rerender } = renderWithIcons(form(true));
  keepsBee(() => rerender(form(false)), () => rerender(form(true)));
});

it('draws both strips where a drop parts one run of tabs', () => {
  const solo: PrefGroup = { name: 'Solo', as: 'section', children: { z: flag('Zed') } };
  renderWithIcons(
    <PrefsForm schema={{ name: 'Root', children: { ...tabs, on, solo } }} layout="list" values={{ on: true }} onChange={() => {}}
      drop={{ nodes: [solo], from: ['solo'], path: 'b', where: 'before' }} />,
  );
  const strips = screen.getAllByRole('tablist').map((el) => within(el).getAllByRole('tab').map((t) => t.textContent));
  expect(strips).toEqual([['Ay'], ['Bee', 'Sea']]);
});
