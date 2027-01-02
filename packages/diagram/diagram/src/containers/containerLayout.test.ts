import { describe, expect, it } from 'vitest';
import { pathContainsPoint, type Path } from '@weasel-js/geom';
import type { RectPose } from '@weasel-js/core';
import { diagramContainerLayout } from './containerLayout';

const C = { id: 'c', bounds: { x: 100, y: 100, width: 200, height: 150 } };
const member = { id: 'm', pose: { x: 150, y: 180, width: 40, height: 20 } };
const title = { id: 'c/title', pose: { x: 0, y: 0, width: 10, height: 10 } };

const regionHas = (layout: ReturnType<typeof diagramContainerLayout>, x: number, y: number) =>
  pathContainsPoint(layout.dropRegion!(C) as Path, x - C.bounds.x, y - C.bounds.y);

describe('diagramContainerLayout', () => {
  it('takes drops in the body below a top header, not in the header', () => {
    const layout = diagramContainerLayout({ header: { side: 'top', size: 30 } });
    expect(regionHas(layout, 150, 110)).toBe(false);
    expect(regionHas(layout, 150, 140)).toBe(true);
  });

  it('takes drops past the header the container\'s own trait gives', () => {
    const layout = diagramContainerLayout({ header: { side: 'top', size: 30 } });
    const node = { data: { diagram: { container: { role: 'container', header: { side: 'top', size: 60 } } } } };
    const region = layout.dropRegion!({ ...C, node } as never) as Path;
    expect(pathContainsPoint(region, 50, 45)).toBe(false);
    expect(pathContainsPoint(region, 50, 65)).toBe(true);
  });

  it('takes drops beside a left header', () => {
    const layout = diagramContainerLayout({ header: { side: 'left', size: 30 } });
    expect(regionHas(layout, 110, 200)).toBe(false);
    expect(regionHas(layout, 140, 200)).toBe(true);
  });

  it('leaves members where they are and puts the title in the header', () => {
    const layout = diagramContainerLayout({ header: { side: 'top', size: 30 } });
    const poses = layout.childPoses(C, [member, title]);
    expect(poses.has('m')).toBe(false);
    expect(poses.get('c/title')).toEqual({ x: 100, y: 100, width: 200, height: 30 });
  });

  it('turns the title a quarter to run up a left header', () => {
    const layout = diagramContainerLayout({ header: { side: 'left', size: 30 } });
    const t = layout.childPoses(C, [title]).get('c/title')!;
    expect(t.rotation).toBeCloseTo(-Math.PI / 2);
    expect({ cx: t.x + t.width / 2, cy: t.y + t.height / 2, width: t.width, height: t.height })
      .toEqual({ cx: 115, cy: 175, width: 150, height: 30 });
  });

  it('drops a member where the drag put it, as one transform', () => {
    const layout = diagramContainerLayout();
    const dragged = { id: 'm', originPose: { x: 0, y: 0, width: 40, height: 20 }, pose: member.pose, sourceContainerId: null, probe: { x: 170, y: 190 } };
    const drop = { members: [dragged] };
    const targets = layout.getDropTargets(C, [], drop);
    const target = layout.snap.pickTarget(targets, dragged.probe);
    const ops = layout.commitDrop(C, [], drop, target);
    expect(ops).toHaveLength(1);
    expect((ops[0]!.args as { to: RectPose }).to).toEqual(member.pose);
  });

  it('drops every member of a drop where the drag put it', () => {
    const layout = diagramContainerLayout();
    const at = (id: string, x: number) => {
      const pose = { x, y: 150, width: 40, height: 20 };
      return { id, originPose: { ...pose, y: 0 }, pose, sourceContainerId: null, probe: { x: x + 20, y: 160 } };
    };
    const drop = { members: [at('m', 150), at('n', 220)] };
    const target = layout.snap.pickTarget(layout.getDropTargets(C, [], drop), drop.members[0]!.probe);
    const ops = layout.commitDrop(C, [], drop, target);
    expect(ops.map((op) => [(op.args as { id: string }).id, (op.args as { to: RectPose }).to.x])).toEqual([['m', 150], ['n', 220]]);
  });
});
