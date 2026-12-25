import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { IDENTITY_POSE_COMPOSITION, asNodeId, createScene, type NodePropertiesEntry, type NodeRoutingEntry } from '@weasel-js/core';
import type { PrefLeaf, PrefSection } from '@weasel-js/prefs';
import { SelectionPanel } from './SelectionPanel';

afterEach(cleanup);

type Extra = Record<string, unknown>;
const routing: NodeRoutingEntry[] = [{ name: 'thing', matches: () => true }];
const flag = (name: string, extra: Extra = {}): PrefLeaf =>
  ({ kind: 'boolean', name, description: '', default: false, ...extra }) as PrefLeaf;
const num = (name: string, extra: Extra = {}): PrefLeaf => ({ kind: 'number', name, description: '', default: 0, ...extra }) as PrefLeaf;
const hiddenUnlessOn = { showIf: { path: 'data.on' } };

/** An object leaf whose `shadow` section draws its `cast` switch in its heading, and whose `line` bar fuses two
 *  flags, one hidden unless `on`, beside a number hidden unless `on`. Reached directly or through an alias. */
const box = (cast: Extra): PrefLeaf => ({ kind: 'object', name: 'Box', description: '', default: {}, children: {
  shadow: { name: 'Shadow', members: { cast: flag('Cast', { control: 'switch', heading: true, ...cast }), blur: num('Blur') } },
  line: { name: 'Line', as: 'bar', members: {
    bold: flag('Bold', { control: 'toggle', pair: { with: ['italic'], label: 'Style' } }),
    italic: flag('Italic', { control: 'toggle', ...hiddenUnlessOn }),
    size: num('Size', hiddenUnlessOn),
  } },
} }) as PrefLeaf;

function panel(opts: { cast?: Extra; alias?: boolean; marked?: readonly string[]; onMark?: (path: string) => void; markHidden?: boolean } = {}) {
  const scene = createScene<unknown, 'default', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'default' }] });
  scene.add({ id: asNodeId('n'), kind: 'mark', layer: 'default', pose: {}, data: { on: false, box: {} } });
  const members: PrefSection['members'] = opts.alias
    ? { 'data.on': flag('On'), look: { name: 'Look', members: { 'data.box': box(opts.cast ?? {}) } }, view: { name: 'View', members: { mine: { kind: 'alias', name: '', description: '', default: undefined, of: 'data.box' } as unknown as PrefLeaf } } }
    : { 'data.on': flag('On'), 'data.box': box(opts.cast ?? {}) };
  const properties: NodePropertiesEntry[] = [{ name: 'thing', schema: { name: 'Thing', members } }];
  return render(
    <SelectionPanel scene={scene} selection={{ current: [asNodeId('n')] }} properties={properties} routing={routing}
      marked={opts.marked} onMark={opts.onMark} markHidden={opts.markHidden} />,
  ).container;
}

const holder = (el: Element): Element => el.closest('[data-pref-path]')!;

describe('a field an object leaf lifts into a section heading', () => {
  it('is its own selection target: pressed, focused, and selected from outside', () => {
    const container = panel({ marked: ['data.box.cast'] });
    const marked = screen.getByRole('switch', { name: 'Shadow' });
    expect(holder(marked).getAttribute('data-pref-path')).toBe('data.box.cast');
    expect(holder(marked)).toHaveAttribute('data-selected');
    expect([...container.querySelectorAll('[data-selected]')].map((el) => el.getAttribute('data-pref-path'))).toEqual(['data.box.cast']);
    cleanup();
    const onMark = vi.fn();
    panel({ onMark });
    // The switch keeps its own press, so the press lands on what holds it, as one beside the switch would.
    fireEvent.pointerDown(holder(screen.getByRole('switch', { name: 'Shadow' })));
    expect(onMark).toHaveBeenLastCalledWith('data.box.cast', expect.anything());
    cleanup();
    const onFocus = vi.fn();
    panel({ onMark: onFocus });
    fireEvent.focus(screen.getByRole('switch', { name: 'Shadow' }));
    expect(onFocus).toHaveBeenLastCalledWith('data.box.cast', expect.anything());
  });

  it('keeps its hidden mark', () => {
    panel({ cast: hiddenUnlessOn, markHidden: true });
    const cast = holder(screen.getByRole('switch', { name: 'Shadow' }));
    expect(cast).toHaveAttribute('data-pref-hidden');
    expect(cast.textContent).toContain('hidden');
  });

  it('is marked under the alias that draws it', () => {
    panel({ alias: true, cast: hiddenUnlessOn, markHidden: true });
    const paths = screen.getAllByRole('switch', { name: 'Shadow' }).map((el) => holder(el).getAttribute('data-pref-path'));
    expect(paths.sort()).toEqual(['data.box.cast', 'mine.cast']);
    for (const el of screen.getAllByRole('switch', { name: 'Shadow' })) expect(holder(el)).toHaveAttribute('data-pref-hidden');
  });
});

describe('a hidden field of an object leaf on a bar', () => {
  it('keeps its hidden mark and badge, and a fused cell partly hidden carries none', () => {
    const container = panel({ markHidden: true });
    const size = container.querySelector('[data-pref-path="data.box.size"]')!;
    expect(size).toHaveAttribute('data-pref-hidden');
    expect(size.textContent).toContain('hidden');
    const style = container.querySelector('[data-pref-path="data.box.bold"]')!;
    expect(style).not.toHaveAttribute('data-pref-hidden');
  });

  it('is marked under an alias too', () => {
    const container = panel({ alias: true, markHidden: true });
    expect(container.querySelector('[data-pref-path="mine.size"]')).toHaveAttribute('data-pref-hidden');
  });
});
