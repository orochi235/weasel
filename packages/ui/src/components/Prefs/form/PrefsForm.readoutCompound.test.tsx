import { cleanup, screen } from '@testing-library/react';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PrefsForm } from './PrefsForm';
import { renderWithIcons } from '../../../testing/withIcons';

afterEach(cleanup);

const gain = { kind: 'number', name: 'Gain', description: '', default: 0 } as PrefLeaf;
const shape = {
  kind: 'union', name: 'Shape', description: '', tag: 'type', default: { type: 'box', side: 1 }, readout: true,
  variants: {
    box: { kind: 'object', name: 'Box', description: '', default: { side: 1 }, children: { side: { kind: 'number', name: 'Side', description: '', default: 1 } } },
    dot: { kind: 'object', name: 'Dot', description: '', default: {}, children: {} },
  },
} as PrefLeaf;
const schema: PrefGroup = {
  name: '',
  children: {
    gains: { kind: 'list', name: 'Gains', description: '', default: [], item: gain, readout: true } as PrefLeaf,
    byName: { kind: 'map', name: 'By name', description: '', default: {}, item: gain, readout: true } as PrefLeaf,
    shape,
  },
};

describe('PrefsForm readout compounds', () => {
  it('draws a readout list, map, and union read-only throughout', () => {
    const onChange = vi.fn();
    renderWithIcons(<PrefsForm schema={schema} values={{ gains: [1], byName: { a: 2 }, shape: { type: 'box', side: 3 } }} onChange={onChange} />);
    for (const add of screen.getAllByRole('button', { name: /^Add/ })) expect(add).toBeDisabled();
    for (const remove of screen.getAllByRole('button', { name: /^Remove/ })) expect(remove).toBeDisabled();
    // Every value inside is drawn as a readout: an output, not a field.
    expect(screen.queryAllByRole('spinbutton')).toHaveLength(0);
    expect(screen.queryAllByRole('combobox')).toHaveLength(0);
    expect(screen.queryAllByRole('button', { name: 'Shape' })).toHaveLength(0);
    for (const name of ['Gain 1', 'Gain a', 'Shape', 'Side']) expect(screen.getByRole('status', { name })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /key/ })).toHaveAttribute('readonly');
    expect(onChange).not.toHaveBeenCalled();
  });
});
