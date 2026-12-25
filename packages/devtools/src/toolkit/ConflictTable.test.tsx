import { render } from '@testing-library/react';
import type { Conflict } from '@weasel-js/core/routing';
import { describe, expect, it } from 'vitest';
import { ConflictTable } from './ConflictTable';

const tie = (channel: string): Conflict => ({
  phase: 'engaged', phaseAtoms: [{ channel, phase: 'engaged' }], gesture: 'click', arg: undefined, target: undefined,
  modifiers: { shift: 'required' }, ownerIds: ['a', 'b'],
}) as unknown as Conflict;

describe('ConflictTable', () => {
  it('names the channel each tie is gated on, and keeps the modifiers in their own column', () => {
    const { container } = render(<ConflictTable conflicts={[tie('pen'), tie('brush')]} />);
    const routes = [...container.querySelectorAll('tbody tr')].map((tr) => tr.querySelector('td')?.textContent ?? '');
    expect(routes).toHaveLength(2);
    expect(routes[0]).toContain('pen');
    expect(routes[1]).toContain('brush');
    expect(routes[0]).not.toContain('shift');
  });
});
