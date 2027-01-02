import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { ContainerStencil } from './containers/containerStencils';
import type { Rect } from '@weasel-js/geom';
import { stencilInsertOps, type DiagramStencil } from './stencil';
import { StencilGhost } from './StencilGhost';

const style = { fill: '#fff', stroke: '#000', text: '#000', dash: [4, 4] };

describe('StencilGhost', () => {
  it('draws a container undashed, as the container it inserts is', () => {
    const stencil: ContainerStencil = { id: 'c', label: 'Container', role: 'container', size: { width: 80, height: 60 } };
    const { container } = render(<StencilGhost stencil={stencil} style={style} />);
    expect(container.querySelector('path')!.getAttribute('stroke-dasharray')).toBeNull();
  });

  it.each([
    ['the defaults', {}],
    ['a font and a measure', {
      font: { fontFamily: 'Inter', fontSize: 20 },
      measure: (text: string, s: { fontSize?: number }) => ({ width: text.length * s.fontSize!, height: s.fontSize! * 2 }),
    }],
  ])('draws a stencil its rows outgrow at the size a click inserts it at, with %s', (_name, text) => {
    const stencil: DiagramStencil = {
      id: 's', label: 'S', outline: 'rect', size: { width: 40, height: 20 },
      rows: [{ kind: 'label', text: 'A long title' }, { kind: 'field', label: 'owner', value: 'someone' }],
    };
    const { ops } = stencilInsertOps(stencil, { x: 0, y: 0, width: 0, height: 0 }, { layer: 'main', newId: () => 'n', ...text });
    const { pose } = (ops[0]!.args as { node: { pose: Rect } }).node;
    expect(pose.width).toBeGreaterThan(40);
    const { container } = render(<StencilGhost stencil={stencil} style={{ ...style, strokeWidth: 2 }} scale={3} {...text} />);
    const svg = container.querySelector('svg')!;
    expect(Number(svg.getAttribute('width'))).toBeCloseTo((pose.width + 2) * 3);
    expect(Number(svg.getAttribute('height'))).toBeCloseTo((pose.height + 2) * 3);
  });
});
