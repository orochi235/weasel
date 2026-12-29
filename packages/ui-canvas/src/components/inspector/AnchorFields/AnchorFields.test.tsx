import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { pathFromD, type AnchorFieldValues } from '@weasel-js/geom';
import type { DepRegistry } from '@weasel-js/routing';
import { ActionsProvider, DepRegistryProvider, useActionsRegistry, useDepRegistry } from '@weasel-js/routing/react';
import { createEditAnchorsDepForTests } from '@weasel-js/core/test-seams';
import { useEffect } from 'react';
import { AnchorFields } from './AnchorFields';

function setup(values: AnchorFieldValues) {
  const write = vi.fn();
  render(<AnchorFields fields={{ values, write }} accepts={{ pt: 1, in: 72 }} emptyState={<em>No anchors</em>} />);
  const type = (name: string, text: string) => {
    const field = screen.getByRole('spinbutton', { name });
    fireEvent.change(field, { target: { value: text } });
    fireEvent.blur(field);
  };
  return { write, type };
}

describe('AnchorFields', () => {
  it.each(['anchor', 'path'])('discards a draft when the edited %s changes at the same Y', (target) => {
    const path = pathFromD('M0 0 L10 0');
    const dep = createEditAnchorsDepForTests({
      editingId: 'first',
      selectedAnchors: new Set([0]),
      getEditablePath: () => path,
    });
    const write = vi.fn();
    const registry: { current: DepRegistry | null } = { current: null };
    function Register() {
      const deps = useDepRegistry();
      const actions = useActionsRegistry();
      useEffect(() => {
        registry.current = deps;
        deps.register('editAnchors', () => dep);
        actions?.register({
          id: 'setAnchorField', label: 'Set anchor field',
          invoker: { timing: 'immediate', run: (_deps, params) => { write(params); } },
        });
      }, [deps, actions]);
      return null;
    }
    render(<DepRegistryProvider><ActionsProvider><Register /><AnchorFields /></ActionsProvider></DepRegistryProvider>);
    const y = screen.getByRole('spinbutton', { name: 'Y' });
    fireEvent.focus(y);
    fireEvent.change(y, { target: { value: '20' } });
    act(() => {
      if (target === 'anchor') dep.selectedAnchors = new Set([1]);
      else dep.editingId = 'second';
      registry.current?.changed?.();
    });
    const next = screen.getByRole('spinbutton', { name: 'Y' });
    expect(next).toHaveValue('0');
    fireEvent.keyDown(next, { key: 'Enter' });
    expect(write).not.toHaveBeenCalled();
    fireEvent.change(next, { target: { value: '30' } });
    fireEvent.blur(next);
    expect(write).toHaveBeenCalledWith({ field: 'y', to: 30 });
  });

  it('shows its empty state with no anchor selected', () => {
    setup({});
    expect(screen.getByText('No anchors')).toBeInTheDocument();
  });

  it('reads a field the anchors disagree on as Mixed, and takes a value or an offset for all of them', () => {
    const { write, type } = setup({ x: 40, y: null });
    expect(screen.getByRole('spinbutton', { name: 'X' })).toHaveValue('40');
    expect(screen.getByRole('spinbutton', { name: 'Y' })).toHaveAttribute('placeholder', 'Mixed');
    type('Y', '1in');
    expect(write).toHaveBeenLastCalledWith('y', { to: 72 });
    type('Y', '-=6');
    expect(write).toHaveBeenLastCalledWith('y', { by: -6 });
  });

  it("shows a lone anchor's handles as points, or as angle and length", () => {
    const { write, type } = setup({ x: 0, y: 0, outX: 10, outY: 0, outAngle: 0, outLength: 10 });
    expect(screen.getByRole('spinbutton', { name: 'Out X' })).toHaveValue('10');
    expect(screen.queryByRole('spinbutton', { name: 'In X' })).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: 'Angle / length' }));
    type('Out angle', '+=15');
    expect(write).toHaveBeenLastCalledWith('outAngle', { by: 15 });
  });

  it('shows a Y-only source and settles an edit', () => {
    const { write, type } = setup({ y: null });
    expect(screen.getByRole('spinbutton', { name: 'Y' })).toHaveAttribute('placeholder', 'Mixed');
    type('Y', '120');
    expect(write).toHaveBeenCalledWith('y', { to: 120 });
  });

  it('shows polar fields when they are the only available form', () => {
    setup({ x: 0, y: 0, outAngle: 90, outLength: 10 });
    expect(screen.queryByRole('spinbutton', { name: 'Out X' })).toBeNull();
    expect(screen.queryByRole('radio', { name: 'Angle / length' })).toBeNull();
    expect(screen.getByRole('spinbutton', { name: 'Out length' })).toHaveValue('10');
  });

  it('shows point fields when they are the only available form', () => {
    setup({ x: 0, y: 0, inX: -5, inY: 0 });
    expect(screen.queryByRole('radio', { name: 'X / Y' })).toBeNull();
    expect(screen.getByRole('spinbutton', { name: 'In X' })).toHaveValue('−5');
  });

  it('offers the handle toggle with one handle as points and the other polar', () => {
    setup({ x: 0, y: 0, inX: -5, inY: 0, outAngle: 0, outLength: 8 });
    expect(screen.getByRole('spinbutton', { name: 'In X' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: 'Angle / length' }));
    expect(screen.getByRole('spinbutton', { name: 'Out length' })).toHaveValue('8');
    expect(screen.queryByRole('spinbutton', { name: 'In X' })).toBeNull();
  });

  it('offers no handle toggle for an anchor with no handle', () => {
    setup({ x: 0, y: 0 });
    expect(screen.queryByRole('radio', { name: 'Angle / length' })).toBeNull();
  });
});
