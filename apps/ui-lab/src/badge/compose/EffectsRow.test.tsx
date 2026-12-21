import '../../labTestSetup';
import { fireEvent, screen } from '@testing-library/react';
import type { LeafRenderer } from '@weasel-js/labkit';
import { BADGE_EFFECTS } from '@weasel-js/ui/components/Badge';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { describe, expect, it, vi } from 'vitest';
import { addEffect } from '../effects';
import { effectsRenderer } from './EffectsRow';

type RowContext = Parameters<LeafRenderer>[0];

describe('the effects row', () => {
  it('takes no edit while its row is disabled', () => {
    const setValue = vi.fn();
    const ctx = { value: addEffect([], 'shadow'), setValue, disabled: true } as unknown as RowContext;
    renderWithIcons(<>{effectsRenderer(ctx)}</>);
    fireEvent.click(screen.getByRole('button', { name: 'Remove Shadow' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Run Shadow' }));
    expect(setValue).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /Add effect/ })).toBeDisabled();
  });

  it('closes the open card when the stack is replaced under its id, and keeps it through an edit', () => {
    const row = (value: unknown) => <>{effectsRenderer({ value, setValue: vi.fn() } as unknown as RowContext)}</>;
    const [a, b] = BADGE_EFFECTS;
    const stack = addEffect(addEffect([], a!), a!);
    const { rerender } = renderWithIcons(row(stack));
    const second = () => screen.getAllByRole('button', { name: /^Drag to reorder/ })[1]!;
    fireEvent.click(second());
    expect(second()).toHaveAttribute('aria-pressed', 'true');
    rerender(row(stack.map((e) => (e.id === 2 ? { ...e, params: { ...e.params, x: 1 } } : e))));
    expect(second()).toHaveAttribute('aria-pressed', 'true');
    const loaded = addEffect(addEffect([], a!), b!);
    rerender(row(loaded));
    expect(second()).toHaveAttribute('aria-pressed', 'false');
    rerender(row(stack));
    expect(second()).toHaveAttribute('aria-pressed', 'false');
  });
});
