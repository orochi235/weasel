import { act, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { asNodeId, createScene, type NodePropertiesEntry, type NodeRoutingEntry } from '@weasel-js/core';
import { SelectionPanel } from './SelectionPanel';
import { renderWithIcons } from '../../../testing/withIcons';
import { type Layer, type Pose, selectionOf } from '../../../testing/rectScene';

interface FlagData { kind: string; underline?: boolean; strikethrough?: boolean; overline?: boolean; style?: Record<string, boolean> }
const flag = (name: string, extra: Record<string, unknown> = {}) =>
  ({ kind: 'boolean', name, description: '', default: false, control: 'toggle', short: [name[0]!], ...extra }) as const;
const routing: NodeRoutingEntry[] = [{ name: 'text', matches: (d) => (d as FlagData)?.kind === 'text' }];
const topLevel: NodePropertiesEntry[] = [{ name: 'text', schema: { name: 'Properties', members: {
  'data.underline': flag('Underline', { pair: { with: ['data.strikethrough', 'data.overline'], label: 'Decoration' } }),
  'data.strikethrough': flag('Strikethrough'), 'data.overline': flag('Overline') } } }];
const inObject: NodePropertiesEntry[] = [{ name: 'text', schema: { name: 'Properties', members: {
  'data.style': { kind: 'object', name: 'Style', description: '', default: {}, children: {
    underline: flag('Underline', { pair: { with: ['data.style.strikethrough', 'data.style.overline'], label: 'Decoration' } }),
    strikethrough: flag('Strikethrough'), overline: flag('Overline'),
  } },
} } }];

afterEach(() => { delete (document as { elementFromPoint?: unknown }).elementFromPoint; });

/** One underlined node and one plain, each read back as `[underline, strikethrough]`. */
function panel(properties: NodePropertiesEntry[], nested: boolean) {
  const scene = createScene<FlagData, Layer, Pose>({ systemLayers: [{ id: 'default' }] });
  const add = (id: string, underline: boolean) => {
    const flags = { underline, strikethrough: false, overline: false };
    scene.add({ id: asNodeId(id), kind: 'mark', layer: 'default', pose: { x: 0, y: 0, width: 10, height: 10 }, data: nested ? { kind: 'text', style: flags } : { kind: 'text', ...flags } });
  };
  add('t1', true);
  add('t2', false);
  renderWithIcons(<SelectionPanel scene={scene} selection={selectionOf(['t1', 't2'])} properties={properties} routing={routing} />);
  const flags = ['Underline', 'Strikethrough', 'Overline'].map((n) => screen.getByRole('button', { name: new RegExp(`${n}$`) }));
  document.elementFromPoint = (x: number) => flags[Math.floor(x / 10)] ?? null;
  const read = (id: string) => {
    const data = (scene.get(asNodeId(id)) as { data: FlagData }).data;
    const at = nested ? data.style! : data;
    return [at.underline, at.strikethrough];
  };
  const fire = (type: string, x: number, alt = false) => act(() => {
    flags[Math.floor(x / 10)]!.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, button: 0, buttons: 1, clientX: x, clientY: 5, altKey: alt }));
  });
  // The click a release makes, which a sweep that ran takes as its own.
  const click = (x: number, alt = false) => act(() => {
    flags[Math.floor(x / 10)]!.dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0, altKey: alt }));
  });
  const escape = () => act(() => { flags[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
  return { scene, flags, read, fire, click, escape };
}

for (const [where, properties, nested] of [['top-level flags', topLevel, false], ['flags of an object leaf', inObject, true]] as const) {
  describe(`a flag bar over a mixed selection, for ${where}`, () => {
    it('draws the flag they disagree on mixed', () => {
      const { flags } = panel(properties, nested);
      expect(flags[0]!.getAttribute('aria-pressed')).toBe('mixed');
    });

    it('turns a mixed flag off in every node when another is soloed, one undo step for each flag it changes', () => {
      const { scene, read, fire, click } = panel(properties, nested);
      fire('pointerdown', 15, true);
      fire('pointerup', 15, true);
      click(15, true);
      expect([read('t1'), read('t2')]).toEqual([[false, true], [false, true]]);
      act(() => scene.undo());
      act(() => scene.undo());
      expect([read('t1'), read('t2')]).toEqual([[true, false], [false, false]]);
    });

    it('puts each node back as it was when a sweep is canceled', () => {
      const { read, fire, escape } = panel(properties, nested);
      fire('pointerdown', 5);
      fire('pointermove', 15);
      expect([read('t1'), read('t2')]).toEqual([[true, true], [true, true]]);
      escape();
      expect([read('t1'), read('t2')]).toEqual([[true, false], [false, false]]);
    });

    it('commits a released sweep, which undo takes back', () => {
      const { scene, read, fire, click } = panel(properties, nested);
      fire('pointerdown', 5);
      fire('pointermove', 5);
      fire('pointerup', 5);
      click(5);
      expect([read('t1'), read('t2')]).toEqual([[true, false], [true, false]]);
      act(() => scene.undo());
      expect([read('t1'), read('t2')]).toEqual([[true, false], [false, false]]);
    });
  });
}
