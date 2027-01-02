import { afterEach, expect, it, vi } from 'vitest';
import { useState, type ComponentProps } from 'react';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { SETTINGS } from '@weasel-js/prefs/testing/editAssetSet';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { StructurePane } from './StructurePane';

afterEach(cleanup);

function Pane(props: Partial<ComponentProps<typeof StructurePane>>) {
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);
  return (
    <>
      <div ref={setSlot} />
      <StructurePane schema={SETTINGS} onChange={() => true} selected={['view/grid']} lead="view/grid" onPick={vi.fn()} onSelect={vi.fn()} changed={new Set()}
        kinds={['boolean']} types={[]} expanded={new Set(['view'])} onExpandedChange={vi.fn()} toolSlot={slot} shelfSlot={null}
        onRemove={vi.fn()} onMove={vi.fn()} onCopy={vi.fn()} onAlias={vi.fn()} {...props} />
    </>
  );
}

const link = () => screen.getByRole('button', { name: 'Add alias' });

it('holds the link tool to the shape a link drag is held to', () => {
  const { rerender } = renderWithIcons(<Pane />);
  expect(link()).toBeEnabled();
  rerender(<Pane fits={(parent, nodes) => parent !== 'view' || nodes.every((n) => !('kind' in n) || n.kind !== 'alias')} />);
  expect(link()).toBeDisabled();
});

it('still links a leaf that sits on no page, beside it', () => {
  const loose = { ...SETTINGS, children: { ...SETTINGS.children, odd: { kind: 'boolean' as const, name: 'Odd', description: '', default: true } } };
  renderWithIcons(<Pane schema={loose} selected={['odd']} lead="odd" />);
  expect(link()).toBeEnabled();
});

it('opens and selects nothing for a group the schema refused', () => {
  const onChange = vi.fn(() => false);
  const onSelect = vi.fn();
  const onExpandedChange = vi.fn();
  renderWithIcons(<Pane selected={['view']} lead="view" {...{ onChange, onSelect, onExpandedChange }} />);
  fireEvent.click(screen.getByRole('button', { name: 'Add group' }));
  const dialog = screen.getByRole('dialog');
  fireEvent.change(within(dialog).getByRole('textbox', { name: 'Name' }), { target: { value: 'More' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Add' }));
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onSelect).not.toHaveBeenCalled();
  expect(onExpandedChange).not.toHaveBeenCalled();
});
