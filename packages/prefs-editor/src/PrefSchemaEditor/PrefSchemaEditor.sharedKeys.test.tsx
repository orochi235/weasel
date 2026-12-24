import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import type { PrefGroup, PrefLeaf, PrefSection } from '@weasel-js/prefs';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { PrefSchemaEditor } from './PrefSchemaEditor';

afterEach(cleanup);

const flag = (on: boolean): PrefLeaf => ({ kind: 'boolean', name: 'Visible', description: '', default: on, enableIf: { path: 'visible' } });
const members: PrefSection['members'] = {
  fill: { name: 'Fill', members: { visible: flag(true) } },
  stroke: { name: 'Stroke', members: { visible: flag(false) } },
  shown: { kind: 'alias', name: '', description: '', default: undefined, of: 'visible' } as PrefLeaf,
};
const shape = { kind: 'object', name: 'Shape', description: '', default: {}, children: members } as PrefLeaf;

describe('PrefSchemaEditor over a schema where two leaves share a key', () => {
  it.each<[string, PrefSection | PrefGroup]>([
    ['a section root', { name: 'Rect', members }],
    ['an object leaf', { name: 'Prefs', children: { page: { name: 'Page', children: { shape } } } }],
  ])('opens %s with its marks, and says why there is no preview', (_name, schema) => {
    renderWithIcons(<PrefSchemaEditor schema={schema} onChange={() => {}} />);
    const structure = within(screen.getByRole('tree', { name: 'Schema structure' }));
    expect(structure.getAllByText('key taken')).toHaveLength(2);
    expect(screen.getByRole('region', { name: 'Live preview' })).toHaveTextContent('Two prefs share the key "visible"');
    for (const key of ['shape', 'visible', 'shown']) for (const row of structure.queryAllByText(key)) fireEvent.click(row);
    expect(screen.getByRole('region', { name: 'Attributes' })).toBeInTheDocument();
  });
});
