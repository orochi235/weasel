import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import type { PrefGroup, PrefLeaf, PrefSection } from '@weasel-js/prefs';
import { PrefSchemaEditor } from '../PrefSchemaEditor';
import { keyedRow } from './treeRows.fixture';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { isApplePlatform } from '@weasel-js/gestures';

const MOD = isApplePlatform() ? { metaKey: true } : { ctrlKey: true };

afterEach(cleanup);

const SCHEMA: PrefGroup = {
  name: 'Prefs',
  children: {
    view: { name: 'View', children: {
      grid: { kind: 'string', name: 'Grid color', description: '', default: '' },
      snap: { kind: 'boolean', name: 'Snap', description: '', default: false },
    } },
  },
};

const structure = () => screen.getByRole('tree', { name: 'Schema structure' });
const row = (key: string) => keyedRow(structure(), key)!.firstElementChild as HTMLElement;
/** The drag ghost, which is portaled out of the editor and hidden from assistive tech. */
const ghost = () => document.querySelector<HTMLElement>('[aria-hidden="true"][class*="ghost"]');

describe('PrefSchemaEditor, a drag begun in the structure tree', () => {
  // jsdom gives the tree no box, so every point is outside it: the proxy for a drag that has left the tree.
  it('shows the node as the form draws it once the drag has left the tree, not the tree\'s row', () => {
    renderWithIcons(<PrefSchemaEditor schema={SCHEMA} onChange={() => {}} />);
    const tree = structure();
    tree.setPointerCapture = vi.fn();
    tree.releasePointerCapture = vi.fn();
    fireEvent.pointerDown(row('grid'), { pointerId: 1, button: 0, clientX: 20, clientY: 20 });
    fireEvent.pointerMove(document, { pointerId: 1, clientX: 400, clientY: 200 });
    const drawn = ghost();
    expect(drawn).not.toBeNull();
    // The form's row for the pref: its label and its control, where the tree's row is the name and the key.
    expect(within(drawn!).getByRole('textbox', { name: 'Grid color', hidden: true })).toBeInTheDocument();
    expect(drawn!.textContent).not.toContain('grid');
    fireEvent.pointerUp(document, { pointerId: 1, clientX: 400, clientY: 200 });
    expect(ghost()).toBeNull();
  });

  const dragOut = (schema: PrefGroup | PrefSection, key: string): HTMLElement => {
    renderWithIcons(<PrefSchemaEditor schema={schema} onChange={() => {}} />);
    const tree = structure();
    tree.setPointerCapture = vi.fn();
    tree.releasePointerCapture = vi.fn();
    fireEvent.pointerDown(row(key), { pointerId: 1, button: 0, clientX: 20, clientY: 20 });
    fireEvent.pointerMove(document, { pointerId: 1, clientX: 400, clientY: 200 });
    return ghost()!;
  };
  const view = SCHEMA.children.view as PrefGroup;
  const again: PrefLeaf = { kind: 'alias', name: '', description: '', default: undefined, of: 'view.snap' } as PrefLeaf;

  it('draws an alias of the schema\'s own setting as that setting\'s row', () => {
    const drawn = dragOut({ ...SCHEMA, children: { view: { ...view, children: { ...view.children, again } } } }, 'again');
    expect(within(drawn).getByRole('checkbox', { name: 'Snap', hidden: true })).toBeInTheDocument();
  });

  it('draws a ghost over a schema where two leaves share a key', () => {
    const visible = (): PrefSection => ({ name: 'Part', members: { visible: { kind: 'boolean', name: 'Visible', description: '', default: true } } });
    const sections = { fill: visible(), stroke: visible(), odd: { kind: 'boolean', name: 'Odd', description: '', default: true } as PrefLeaf };
    const drawn = dragOut({ name: 'Rect', members: sections }, 'odd');
    expect(within(drawn).getByRole('checkbox', { name: 'Odd', hidden: true })).toBeInTheDocument();
  });

  it.each(['bar', 'menu'] as const)('draws a group with no `as` under a %s root as a heading, not a page', (as) => {
    const drawn = dragOut({ name: 'Tools', as, children: { more: { name: 'More', children: {} } } }, 'more');
    expect(within(drawn).getByRole('heading', { name: 'More', hidden: true })).toBeInTheDocument();
  });

  it('counts the nodes a drag of several carries', () => {
    renderWithIcons(<PrefSchemaEditor schema={SCHEMA} onChange={() => {}} />);
    const tree = structure();
    tree.setPointerCapture = vi.fn();
    tree.releasePointerCapture = vi.fn();
    fireEvent.click(row('grid'));
    fireEvent.click(row('snap'), MOD);
    fireEvent.pointerDown(row('snap'), { pointerId: 1, button: 0, clientX: 20, clientY: 20 });
    fireEvent.pointerMove(document, { pointerId: 1, clientX: 400, clientY: 200 });
    expect(ghost()!.textContent).toContain('2');
    fireEvent.pointerUp(document, { pointerId: 1, clientX: 400, clientY: 200 });
  });
});
