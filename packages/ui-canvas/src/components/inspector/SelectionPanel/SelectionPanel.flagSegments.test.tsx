import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { IDENTITY_POSE_COMPOSITION, asNodeId, createScene, type NodePropertiesEntry, type NodeRoutingEntry } from '@weasel-js/core';
import type { PrefLeaf, PrefSection } from '@weasel-js/prefs';
import { SelectionPanel } from './SelectionPanel';

afterEach(cleanup);

type Extra = Record<string, unknown>;
const routing: NodeRoutingEntry[] = [{ name: 'thing', matches: () => true }];
const flag = (name: string, extra: Extra = {}): PrefLeaf =>
  ({ kind: 'boolean', control: 'toggle', name, description: '', default: false, ...extra }) as PrefLeaf;

/** Bold and Italic paired, Italic shown only while `on`, and disabled with a reason while `locked`. A pair names its
 *  partner by where it lives, `at`. */
const pairOf = (prefix: string, at = prefix) => ({
  [`${prefix}bold`]: flag('Bold', { pair: { with: [`${at}italic`], label: 'Style' } }),
  [`${prefix}italic`]: flag('Italic', { showIf: { path: 'data.on' }, enableIf: { not: { path: 'data.locked' } }, disabledReason: 'Locked' }),
});

const layouts: Record<string, PrefSection['members']> = {
  'a panel row': { 'data.on': flag('On'), 'data.locked': flag('Locked'), ...pairOf('data.') },
  'a bar section': { 'data.on': flag('On'), 'data.locked': flag('Locked'), line: { name: 'Line', as: 'bar', members: pairOf('data.') } },
  'an object leaf': {
    'data.on': flag('On'), 'data.locked': flag('Locked'),
    'data.style': { kind: 'object', name: 'Look', description: '', default: {}, children: pairOf('', 'data.style.') } as PrefLeaf,
  },
};

function panel(members: PrefSection['members'], data: Extra) {
  const scene = createScene<unknown, 'default', unknown>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'default' }] });
  scene.add({ id: asNodeId('n'), kind: 'mark', layer: 'default', pose: {}, data: { style: {}, ...data } });
  const properties: NodePropertiesEntry[] = [{ name: 'thing', schema: { name: 'Thing', members } }];
  return render(<SelectionPanel scene={scene} selection={{ current: [asNodeId('n')] }} properties={properties} routing={routing} markHidden />).container;
}

const segment = (name: string): HTMLElement => screen.getByRole('button', { name: new RegExp(`${name}$`) });

describe('a flag fused into a bar with others', () => {
  for (const [where, members] of Object.entries(layouts)) {
    it(`keeps its own hidden mark beside a shown flag, in ${where}`, () => {
      panel(members, { on: false, locked: false });
      expect(segment('Italic').querySelector('[data-pref-hidden]')).not.toBeNull();
      expect(segment('Bold').querySelector('[data-pref-hidden]')).toBeNull();
    });

    it(`stays focusable and says why it is disabled, in ${where}`, () => {
      panel(members, { on: true, locked: true });
      const italic = segment('Italic');
      expect(italic).not.toBeDisabled();
      expect(italic.getAttribute('aria-disabled')).toBe('true');
      expect(italic.getAttribute('aria-description')).toBe('Locked');
      expect(segment('Bold').getAttribute('aria-disabled')).not.toBe('true');
    });
  }

  it('marks no segment when every flag of the run is hidden, the cell or row carrying the one mark', () => {
    const container = panel({
      'data.on': flag('On'),
      'data.bold': flag('Bold', { showIf: { path: 'data.on' }, pair: { with: ['data.italic'], label: 'Style' } }),
      'data.italic': flag('Italic', { showIf: { path: 'data.on' } }),
    }, { on: false });
    expect(segment('Italic').querySelector('[data-pref-hidden]')).toBeNull();
    expect(container.querySelector('[data-pref-path="data.bold"]')).toHaveAttribute('data-pref-hidden');
  });
});
