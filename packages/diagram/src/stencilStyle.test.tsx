import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Rect } from '@weasel-js/geom';
import { containerBuild } from './containers/containerStencils';
import { STENCIL_GROUPS } from './diagramTypes';
import { stencilInsertOps } from './stencil';
import { StencilGhost } from './StencilGhost';
import { stencilStyleOf } from './stencilStyle';
import { roleStyle } from './theme/resolve';
import { DIAGRAM_THEMES } from './theme/themes';

const plain = DIAGRAM_THEMES.paper!;
/** A theme whose pools and containers differ. */
const theme = {
  ...plain,
  container: { fill: '#111111', stroke: '#222222', text: '#333333' },
  lane: { ...plain.lane, header: { fill: '#444444', stroke: '#555555', text: '#666666' } },
};
const look = { style: roleStyle(theme), theme, containerStyle: theme.container, laneStyles: theme.lane };
const CLICK = { x: 0, y: 0, width: 0, height: 0 };

type Body = { pose: Rect; data: { fill?: { paint: { color: string } }; stroke: { paint: { color: string }; width: number } } };

describe('stencilStyleOf', () => {
  const stencils = [
    ...Object.values(STENCIL_GROUPS).flatMap((g) => g.stencils),
    { id: 'crowded', label: 'Crowded', role: 'pool' as const, size: { width: 300, height: 40 }, lanes: ['a', 'b', 'c', 'd', 'e'] },
  ];
  it.each(stencils.map((s) => [s.id, s] as const))('previews %s in the fill, stroke, and size its insert draws it', (_id, stencil) => {
    let n = 0;
    const common = { layer: 'main', newId: () => `n${n++}` };
    const { ops } = 'role' in stencil
      ? containerBuild(stencil, CLICK, { ...common, style: look.containerStyle, laneStyles: look.laneStyles })
      : stencilInsertOps(stencil, CLICK, { ...common, style: stencilStyleOf(stencil, look) });
    const { pose, data } = (ops[0]!.args as { node: Body }).node;
    const { container } = render(<StencilGhost stencil={stencil} style={stencilStyleOf(stencil, look)} />);
    const svg = container.querySelector('svg')!;
    const path = svg.querySelector('path')!;
    expect(path.getAttribute('fill')).toBe(data.fill!.paint.color);
    expect(path.getAttribute('stroke')).toBe(data.stroke.paint.color);
    expect(Number(svg.getAttribute('width'))).toBeCloseTo(pose.width + data.stroke.width, 6);
    expect(Number(svg.getAttribute('height'))).toBeCloseTo(pose.height + data.stroke.width, 6);
  });
});
