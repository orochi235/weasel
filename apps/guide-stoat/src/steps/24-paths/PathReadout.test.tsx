import { act, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { asNodeId, createScene, type RectPose } from '@weasel-js/core';
import { pathFromD, pathToAnchors } from '@weasel-js/geom';
import { createSelection } from '@weasel-js/editing';
import { createPathEditHost } from '@weasel-js/path-tools';
import { INITIAL, type PathData } from './document';
import { PathReadout } from './PathReadout';

it('shows a path in a group where it is drawn, before and after the group moves', () => {
  const scene = createScene<PathData, 'default', RectPose>({ systemLayers: [{ id: 'default' }], initial: INITIAL });
  const selection = createSelection(scene, () => ({ mode: 'multiple' }));
  const pathEdit = createPathEditHost();
  const box = asNodeId('start');
  act(() => selection.set([box]));
  const view = render(<PathReadout scene={scene} selection={selection} pathEdit={pathEdit} />);
  const corners = () => pathToAnchors(pathFromD(screen.getByLabelText('Path data').textContent!)).anchors[0]
    .map(({ x, y }) => ({ x, y }));
  const before = corners();
  expect(before).toContainEqual({ x: 40, y: 60 });

  // The Group command's result: a frame around the box, which stores its pose in that frame.
  const frame = { x: 30, y: 50, width: 500, height: 250 };
  const group = scene.add({ kind: 'group', layer: 'default', pose: frame, data: INITIAL[0].data });
  const local = scene.composition.decompose(frame, scene.get(box)!.pose)!;
  scene.move(box, group);
  scene.setPose(box, local);
  view.rerender(<PathReadout scene={scene} selection={selection} pathEdit={pathEdit} />);
  expect(corners()).toEqual(before);

  scene.setPose(group, { ...frame, x: frame.x + 100 });
  view.rerender(<PathReadout scene={scene} selection={selection} pathEdit={pathEdit} />);
  expect(corners()).toEqual(before.map(({ x, y }) => ({ x: x + 100, y })));
});

it('reads the open path when the selection holds it, even when another node is selected first', () => {
  const scene = createScene<PathData, 'default', RectPose>({ systemLayers: [{ id: 'default' }], initial: INITIAL });
  const selection = createSelection(scene, () => ({ mode: 'multiple' }));
  const pathEdit = createPathEditHost();
  const ellipse = asNodeId('end');
  act(() => {
    pathEdit.setEditingId(ellipse);
    selection.set([asNodeId('start'), ellipse]);
  });
  const view = render(<PathReadout scene={scene} selection={selection} pathEdit={pathEdit} />);
  expect(screen.getByLabelText('Path edit').textContent).toMatch(/^Open/);
  // The ellipse's anchors, not the rectangle's four corners.
  const anchors = pathToAnchors(pathFromD(screen.getByLabelText('Path data').textContent!)).anchors[0];
  expect(anchors.some(({ inHandle, outHandle }) => inHandle !== undefined || outHandle !== undefined)).toBe(true);

  // Deselected, the host keeps the path; with only the rectangle selected the readout reads it, closed.
  act(() => selection.set([asNodeId('start')]));
  view.rerender(<PathReadout scene={scene} selection={selection} pathEdit={pathEdit} />);
  expect(screen.getByLabelText('Path edit').textContent).toBe('Closed');
  expect(screen.getByLabelText('Path data').textContent).not.toMatch(/C/);
});
