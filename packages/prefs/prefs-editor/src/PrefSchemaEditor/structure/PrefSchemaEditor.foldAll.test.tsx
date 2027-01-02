import { fireEvent, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import type { PrefGroup } from '@weasel-js/prefs';
import { PrefSchemaEditor } from '../PrefSchemaEditor';
import { keyedRow, rowKey } from './treeRows.fixture';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

const flag = (name: string) => ({ kind: 'boolean', name, description: '', default: false }) as const;
const SCHEMA: PrefGroup = {
  name: 'Prefs',
  children: {
    view: { name: 'View', as: 'page', children: { grid: flag('Grid'), rulers: { name: 'Rulers', as: 'section', children: { units: flag('Units') } } } },
    edit: { name: 'Edit', as: 'page', children: { snap: flag('Snap') } },
  },
};

const ALP: PrefGroup = { name: 'Prefs', children: { g: { name: 'G', as: 'page', children: { alpha: flag('Alpha'), beta: flag('Beta'), alpine: flag('Alpine') } } } };

function Live({ start }: { start: PrefGroup }) {
  const [schema, setSchema] = useState(start);
  return <PrefSchemaEditor schema={schema} onChange={setSchema} />;
}

const tree = () => within(screen.getByRole('tree', { name: 'Schema structure' }));
const keys = () => tree().getAllByRole('treeitem').map(rowKey);

describe('PrefSchemaEditor structure folds', () => {
  it('folds every branch from Collapse all, and opens every one from Expand all', () => {
    renderWithIcons(<PrefSchemaEditor schema={SCHEMA} onChange={() => {}} />);
    const header = within(screen.getByRole('region', { name: 'Structure' }));
    fireEvent.click(header.getByRole('button', { name: 'Collapse all' }));
    expect(keys()).toEqual(['view', 'edit']);
    fireEvent.click(header.getByRole('button', { name: 'Expand all' }));
    expect(keys()).toEqual(['view', 'grid', 'rulers', 'units', 'edit', 'snap']);
  });

  it('offers neither while a filter is set', () => {
    renderWithIcons(<PrefSchemaEditor schema={SCHEMA} onChange={() => {}} />);
    fireEvent.change(screen.getByRole('textbox', { name: 'Filter structure' }), { target: { value: 'snap' } });
    expect(screen.getByRole('button', { name: 'Expand all' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Collapse all' })).toBeDisabled();
  });

  it('hands the selection of a removed match on to a row the filter still shows', () => {
    renderWithIcons(<Live start={ALP} />);
    fireEvent.change(screen.getByRole('textbox', { name: 'Filter structure' }), { target: { value: 'Alp' } });
    fireEvent.click(keyedRow(screen.getByRole('tree', { name: 'Schema structure' }), 'alpha')!.firstElementChild!);
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(keyedRow(screen.getByRole('tree', { name: 'Schema structure' }), 'alpine')).toHaveAttribute('aria-selected', 'true');
  });
});
