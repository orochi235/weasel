import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ContainerStencil } from './containers/containerStencils';
import { StencilGhost } from './StencilGhost';

const style = { fill: '#fff', stroke: '#000', text: '#000', dash: [4, 4] };

describe('StencilGhost', () => {
  it('draws a container undashed, as the container it inserts is', () => {
    const stencil: ContainerStencil = { id: 'c', label: 'Container', role: 'container', size: { width: 80, height: 60 } };
    const { container } = render(<StencilGhost stencil={stencil} style={style} />);
    expect(container.querySelector('path')!.getAttribute('stroke-dasharray')).toBeNull();
  });
});
