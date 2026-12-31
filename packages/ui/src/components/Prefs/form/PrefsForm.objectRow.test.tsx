import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { PrefGroup } from '@weasel-js/prefs';
import { afterEach, expect, it, vi } from 'vitest';
import { PrefsForm, type LeafContext } from './PrefsForm';

afterEach(cleanup);

const SCHEMA: PrefGroup = {
  name: 'Prefs',
  children: {
    stroke: {
      kind: 'object',
      name: 'Stroke',
      description: '',
      default: { on: false, width: 1 },
      children: {
        on: { kind: 'boolean', name: 'Visible', description: '', default: false },
        width: { kind: 'number', name: 'Width', description: 'In pixels.', default: 1 },
      },
    },
  },
};

it('shows a field the stored object omits at its default, as a leaf of its own holding nothing shows', () => {
  const onChange = vi.fn();
  render(<PrefsForm layout="list" schema={SCHEMA} values={{ stroke: { on: true } }} onChange={onChange} />);
  expect(screen.getByRole('spinbutton', { name: 'Width' })).toHaveValue('1');
  expect(onChange).not.toHaveBeenCalled();
});

it('does not hand a click on an object leaf\'s name to its first field', () => {
  const onChange = vi.fn();
  render(<PrefsForm layout="list" schema={SCHEMA} values={{}} onChange={onChange} />);
  fireEvent.click(screen.getByText('Stroke'));
  expect(onChange).not.toHaveBeenCalled();
});

it('offers an object leaf\'s field its description, as a row of its own has', () => {
  render(<PrefsForm layout="list" schema={SCHEMA} values={{}} onChange={() => {}} />);
  const control = (name: string): Element | null =>
    screen.getByText(name).closest('[data-property-row]')!.querySelector('[aria-describedby]');
  expect(control('Width')).not.toBeNull();
  expect(control('Visible')).toBeNull();
});

it('writes a field over the leaf\'s default where what is stored is no object, so the value is whole', () => {
  const onChange = vi.fn();
  render(<PrefsForm layout="list" schema={SCHEMA} values={{ stroke: 'thin' }} onChange={onChange} />);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Visible' }));
  expect(onChange).toHaveBeenLastCalledWith('stroke', { on: true, width: 1 });
});

it('collapses the row of a field whose renderer returns null, as a leaf\'s own', () => {
  const width = (ctx: LeafContext) => (ctx.siblings?.on === true ? <output>{String(ctx.value)}</output> : null);
  const form = (on: boolean) => <PrefsForm layout="list" schema={SCHEMA} values={{ stroke: { on } }} onChange={() => {}} renderers={{ 'stroke.width': width }} />;
  const { rerender } = render(form(false));
  expect(screen.queryByText('Width')).not.toBeInTheDocument();
  expect(screen.getByText('Visible')).toBeInTheDocument();
  rerender(form(true));
  expect(screen.getByText('Width')).toBeInTheDocument();
});
