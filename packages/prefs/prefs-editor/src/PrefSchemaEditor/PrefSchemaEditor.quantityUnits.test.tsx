import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { prefLeafLacks, type PrefGroup, type PrefQuantity } from '@weasel-js/prefs';
import { PrefSchemaEditor } from './PrefSchemaEditor';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

afterEach(cleanup);

const START: PrefGroup = {
  name: 'Prefs',
  children: {
    view: { name: 'View', children: {
      margin: {
        kind: 'quantity', name: 'Margin', description: '', default: { value: 12, unit: 'mm' },
        units: { base: 'mm', units: { mm: 1, cm: 10 } },
      },
    } },
  },
};

let latest: PrefGroup = START;
function Live() {
  const [schema, setSchema] = useState(START);
  latest = schema;
  return <PrefSchemaEditor schema={schema} onChange={setSchema} />;
}

it('puts back a unit whose worth was set to zero', () => {
  renderWithIcons(<Live />);
  fireEvent.click(within(screen.getByRole('tree', { name: 'Schema structure' })).getByText('margin'));
  const worth = (value: string) => {
    const cm = screen.getByLabelText('Worth cm');
    fireEvent.change(cm, { target: { value } });
    fireEvent.blur(cm);
  };
  const margin = () => (latest.children.view as PrefGroup).children.margin as PrefQuantity;
  worth('0');
  expect(prefLeafLacks(margin())).toBe('units');
  worth('10');
  expect(margin()).toEqual((START.children.view as PrefGroup).children.margin);
});
