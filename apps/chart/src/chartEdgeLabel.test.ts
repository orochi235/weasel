import { describe, expect, it, vi } from 'vitest';
import { createScene, type RectPose } from '@weasel-js/core';
import type { ActionDeps } from '@weasel-js/routing';
import { DIAGRAM_THEMES, DIAGRAM_THEME_KEY, diagramScene, roleEdgeStyle, withDiagramRegistry } from '@weasel-js/diagram';
import type { ChartScene } from './chartDocument';
import { applyChartTheme } from './theme/applyChartTheme';
import { CHART_EDGE_LABEL } from './useChartDiagram';

describe("chart mode's edge label", () => {
  it("colors a new label by its connector's role, and a theme change keeps it in that role's color", () => {
    const blueprint = DIAGRAM_THEMES.blueprint!;
    const pastel = DIAGRAM_THEMES.pastel!;
    const role = Object.keys(blueprint.roles).find((r) => roleEdgeStyle(blueprint, r).label !== roleEdgeStyle(blueprint).label)!;
    const specs = diagramScene({ nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ id: 'e1', from: 'a', to: 'b', style: role }] }, { theme: blueprint });
    const scene = createScene({
      systemLayers: [{ id: 'main' }], registry: withDiagramRegistry<RectPose>(), initial: specs as never,
    }) as unknown as ChartScene;
    scene.doc.set(DIAGRAM_THEME_KEY, 'blueprint');

    const action = CHART_EDGE_LABEL.actions![0]!;
    if (action.invoker?.timing !== 'immediate') throw new Error('expected an immediate invoker');
    const deps = { scene, nodeAtPoint: () => 'e1', textEdit: { startEdit: vi.fn() } } as unknown as ActionDeps;
    action.invoker.run(deps, { world: { x: -500, y: -500 } });
    const fill = () => (scene.get('e1/label' as never)!.data as { fill: { paint: { color: string } } }).fill.paint.color;
    expect(fill()).toBe(roleEdgeStyle(blueprint, role).label);

    applyChartTheme(scene, pastel);
    expect(fill()).toBe(roleEdgeStyle(pastel, role).label);
  });
});
