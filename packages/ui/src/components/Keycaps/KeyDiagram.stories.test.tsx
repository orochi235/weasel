import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';
import meta, { Ungrouped } from './KeyDiagram.stories';

function Host({ linger }: { linger: number }): ReactElement {
  return <>{Ungrouped.render!({ ...meta.args, linger }, {} as never)}</>;
}

describe('KeyDiagram stories', () => {
  it('hides Ungrouped until a key is held when the linger control is set', () => {
    const { container } = render(<Host linger={2} />);
    const diagram = container.querySelector('[data-lingers]');
    expect(diagram).not.toBeNull();
    expect(diagram).not.toHaveAttribute('data-up');
  });
});
