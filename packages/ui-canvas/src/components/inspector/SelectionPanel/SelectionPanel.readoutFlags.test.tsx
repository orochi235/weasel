import { cleanup, fireEvent, render } from '@testing-library/react';
import { IDENTITY_POSE_COMPOSITION, asNodeId, createScene, type NodePropertiesEntry, type NodeRoutingEntry } from '@weasel-js/core';
import type { PrefLeaf, PrefSection } from '@weasel-js/prefs';
import { afterEach, describe, expect, it } from 'vitest';
import { MARKED } from '@weasel-js/ui/testing/prefs';
import { SelectionPanel } from './SelectionPanel';

afterEach(cleanup);

const flag = (name: string, pair?: { with: string[]; label: string }): PrefLeaf =>
  ({ kind: 'boolean', control: 'toggle', name, description: '', default: false, ...(pair ? { pair } : {}) }) as PrefLeaf;
const pair = { bold: flag('Bold', { with: ['italic'], label: 'Style' }), italic: flag('Italic') };

/** A readout object holding a pair of toggles, laid out in rows or in a section drawn as a bar. */
const schemaOf = (inBar: boolean): PrefSection => ({ name: 'Thing', members: {
  'data.style': { kind: 'object', name: 'Style', description: '', default: {}, readout: true,
    children: inBar ? { line: { name: 'Line', as: 'bar', members: pair } } : pair } as PrefLeaf,
} });

const routing: NodeRoutingEntry[] = [{ name: 'thing', matches: () => true }];

function panel(inBar: boolean, marked?: readonly string[]) {
  const scene = createScene<unknown, 'default', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'default' }] });
  scene.add({ id: asNodeId('n'), kind: 'mark', layer: 'default', pose: {}, data: { style: { bold: false, italic: true } } });
  const properties: NodePropertiesEntry[] = [{ name: 'thing', schema: schemaOf(inBar) }];
  const { container } = render(
    <SelectionPanel scene={scene} selection={{ current: [asNodeId('n')] }} properties={properties} routing={routing} marked={marked} />,
  );
  const style = () => (scene.get(asNodeId('n'))!.data as { style: unknown }).style;
  return { container, style };
}

describe('paired toggles of a readout object', () => {
  for (const inBar of [false, true]) {
    it(`take no edit ${inBar ? 'in a bar section' : 'in rows'}`, () => {
      const { container, style } = panel(inBar);
      const controls = [...container.querySelectorAll<HTMLElement>('button, input')]
        .filter((el) => /Bold|Italic/.test(`${el.getAttribute('aria-label') ?? ''} ${el.textContent ?? ''}`));
      // Each is drawn as the readout it is, and nothing that takes a press.
      expect(controls).toHaveLength(0);
      expect(container.querySelectorAll('output').length).toBeGreaterThanOrEqual(2);
      for (const el of container.querySelectorAll<HTMLElement>('button')) fireEvent.click(el);
      expect(style()).toEqual({ bold: false, italic: true });
    });
  }

  it('are each marked as their own cell in a bar, since no bar fuses them', () => {
    expect([...panel(true, ['data.style.italic']).container.querySelectorAll(MARKED)].map((el) => el.getAttribute('data-pref-path')))
      .toEqual(['data.style.italic']);
  });
});
