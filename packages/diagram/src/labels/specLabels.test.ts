import { describe, expect, it } from 'vitest';
import { IDENTITY_POSE_COMPOSITION, type PoseComposition, type RectPose } from '@weasel-js/core';
import { edgeDerivePath } from '../edge';
import { diagramScene, edgeIdOf, type DiagramData } from '../fromData';
import type { DiagramLabel } from '../labelTrait';
import { createSpecLabelPlacer } from './specLabels';

/** `a` and `b` side by side, with `cover` on the wire just past `a`. */
function specsFor(labelPlacement: DiagramLabel) {
  const edge = { from: 'a', to: 'b', label: 'note', labelPlacement };
  const data: DiagramData = {
    nodes: [
      { id: 'a', lines: [], at: { x: 0, y: 0 }, width: 100, height: 40, pinned: true },
      { id: 'b', lines: [], at: { x: 600, y: 0 }, width: 100, height: 40, pinned: true },
      { id: 'cover', lines: [], at: { x: 110, y: -10 }, width: 80, height: 60, pinned: true },
    ],
    edges: [edge],
  };
  return { specs: diagramScene(data, { layout: 'none' }), id: `${edgeIdOf(edge)}/label` };
}

const labelOf = (specs: ReturnType<typeof specsFor>['specs'], id: string) =>
  (specs.find((s) => s.id === id)!.data?.diagram as { label: DiagramLabel }).label;

describe('createSpecLabelPlacer', () => {
  it('places a label afresh when only its inset changes', () => {
    const near = specsFor({ at: 'start', inset: 4 });
    const far = specsFor({ at: 'start', inset: 300 });
    const fresh = labelOf(createSpecLabelPlacer()(far.specs), far.id);
    expect(labelOf(createSpecLabelPlacer()(near.specs), near.id)).toHaveProperty('placed');
    expect(fresh).not.toHaveProperty('placed');

    const placer = createSpecLabelPlacer();
    placer(near.specs);
    expect(labelOf(placer(far.specs), far.id)).toEqual(fresh);
  });

  it('places a split connector\'s label on the stubs it draws, not the line between pages', () => {
    // `a` on the first page and `b` on the second; `cover` sits on the undrawn
    // line between them, well past the first stub.
    const edge = { from: 'a', to: 'b', label: 'note', labelPlacement: { at: 'mid' as const } };
    const node = (id: string, x: number) => ({ id, lines: [], at: { x, y: 20 }, width: 30, height: 20, pinned: true });
    const specs = diagramScene({
      pages: [{ id: 'p1', width: 200, height: 100 }, { id: 'p2', width: 200, height: 100 }],
      nodes: [node('a', 20), node('b', 360), node('cover', 190)],
      edges: [edge],
    }, { layout: 'none' });
    const id = `${edgeIdOf(edge)}/label`;
    expect(labelOf(createSpecLabelPlacer()(specs), id)).toEqual({ at: 'mid' });
  });

  it('places a label along the route its edge\'s own derivePath draws', () => {
    const edge = { from: 'a', to: 'b', label: 'note', router: 'straight' as const, labelPlacement: { at: 'mid' as const } };
    const node = (id: string, x: number) => ({ id, lines: [], at: { x, y: 0 }, width: 100, height: 40, pinned: true });
    const specs = diagramScene({ nodes: [node('a', 0), node('b', 600), node('cover', 300)], edges: [edge] }, { layout: 'none' });
    const id = `${edgeIdOf(edge)}/label`;
    expect(labelOf(createSpecLabelPlacer()(specs), id)).toHaveProperty('placed');
    // Round below, clear of `cover`.
    const derivePath = edgeDerivePath<RectPose>({
      routers: { straight: ({ from, to }) => [from.point, { x: from.point.x, y: 500 }, { x: to.point.x, y: 500 }, to.point] },
    });
    const around = specs.map((s) => (s.id === edgeIdOf(edge) ? { ...s, derivePath } : s)) as typeof specs;
    expect(labelOf(createSpecLabelPlacer()(around), id)).not.toHaveProperty('placed');
  });

  it('reads a shape inside a container under the composition it is given', () => {
    const composition = IDENTITY_POSE_COMPOSITION as PoseComposition<RectPose>;
    const edge = { from: 'a', to: 'b', label: 'note', router: 'straight' as const, labelPlacement: { at: 'mid' as const } };
    const node = (id: string, x: number) => ({ id, lines: [], at: { x, y: 0 }, width: 100, height: 40, pinned: true });
    const specs = diagramScene({
      nodes: [node('a', 0), node('b', 600), node('cover', 300)],
      edges: [edge],
      containers: [{ id: 'k', role: 'container', label: 'K', members: ['cover'], box: { x: 280, y: -40, width: 140, height: 120 }, pinned: true }],
    }, { layout: 'none', composition });
    expect(labelOf(createSpecLabelPlacer({ composition })(specs), `${edgeIdOf(edge)}/label`)).toHaveProperty('placed');
    expect(labelOf(createSpecLabelPlacer()(specs), `${edgeIdOf(edge)}/label`)).not.toHaveProperty('placed');
  });

  it('places afresh when only a fixed label\'s saved station changes', () => {
    // `fix` runs back along `note`'s line and never dodges; where it stands decides whether `note` must.
    const node = (id: string, x: number) => ({ id, lines: [], at: { x, y: 0 }, width: 100, height: 40, pinned: true });
    const note = { from: 'a', to: 'b', label: 'note', router: 'straight' as const, labelPlacement: { at: 'mid' as const, offset: 9 } };
    const specsWith = (offset: number) => {
      const fix = {
        from: 'b', to: 'a', label: 'note', router: 'straight' as const,
        labelPlacement: { at: 'mid' as const, offset: 9, dodge: false as const, placed: { at: 0.5, offset } },
      };
      return diagramScene({ nodes: [node('a', 0), node('b', 600)], edges: [note, fix] }, { layout: 'none' });
    };
    const id = `${edgeIdOf(note)}/label`;
    const over = specsWith(-9);
    const under = specsWith(9);
    const freshOver = labelOf(createSpecLabelPlacer()(over), id);
    const freshUnder = labelOf(createSpecLabelPlacer()(under), id);
    expect(freshOver).not.toEqual(freshUnder);

    const placer = createSpecLabelPlacer();
    placer(over);
    expect(labelOf(placer(under), id)).toEqual(freshUnder);
  });
});
