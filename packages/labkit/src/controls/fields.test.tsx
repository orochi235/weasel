import { fireEvent, render, screen } from '@testing-library/react';
import type { PrefLeaf, PrefSection } from '@weasel-js/prefs';
import { describe, expect, it, vi } from 'vitest';
import { f } from '../config/builder';
import { resolveConfigSchema } from '../config/resolve';
import { ControlPanel } from './ControlPanel';
import { labField } from './fields';

const leaf = (kind: string, rest: object = {}): PrefLeaf =>
  ({ kind, name: 'Leaf', description: '', default: undefined, ...rest }) as PrefLeaf;

describe('labField', () => {
  it('draws the font pickers ui draws, though the schema does not list their kinds', () => {
    expect(
      labField(leaf('font-family'), { value: 'Inter', write: () => {}, fields: [] }),
    ).toMatchObject({
      kind: 'font-family',
      value: 'Inter',
    });
    expect(
      labField(leaf('font-weight'), { value: 700, write: () => {}, fields: [] }),
    ).toMatchObject({
      kind: 'font-weight',
      value: 700,
    });
  });

  it('has no control for a kind nobody draws, nor for a paint or an object', () => {
    expect(labField(leaf('my-kind'), { value: 1, write: () => {}, fields: [] })).toBeNull();
    expect(labField(leaf('paint'), { value: null, write: () => {}, fields: [] })).toBeNull();
    expect(
      labField(leaf('object', { children: {}, default: {} }), {
        value: {},
        write: () => {},
        fields: [],
      }),
    ).toBeNull();
  });
});

describe('a paired number declared as a slider', () => {
  it('draws a typed input that writes only the value it settles on', () => {
    const setConfig = vi.fn();
    const num = (name: string, extra: object = {}): PrefLeaf =>
      ({ kind: 'number', name, description: '', default: 0, max: 200, ...extra }) as PrefLeaf;
    const schema: PrefSection = {
      name: 'Box',
      members: {
        w: num('W', { control: 'slider', pair: { with: 'h', label: 'Size' } }),
        h: num('H', { control: 'slider' }),
      },
    };
    render(
      <ControlPanel
        schema={resolveConfigSchema(f.prefs(schema), [])}
        config={{ w: 0, h: 0 }}
        setConfig={setConfig}
      />,
    );
    const field = screen.getByLabelText('H');
    fireEvent.change(field, { target: { value: '1' } });
    fireEvent.change(field, { target: { value: '12' } });
    expect(setConfig).not.toHaveBeenCalled();
    fireEvent.blur(field);
    expect(setConfig.mock.calls).toEqual([['h', 12]]);
  });
});
