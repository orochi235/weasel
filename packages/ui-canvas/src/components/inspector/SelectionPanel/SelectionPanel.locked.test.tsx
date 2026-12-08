import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { asNodeId, type NodePropertiesEntry } from '@weasel-js/core';
import { SelectionPanel } from './SelectionPanel';
import { makeScene, routing, selectionOf } from '../../../testing/rectScene';

const properties: NodePropertiesEntry[] = [
  {
    name: 'rect',
    schema: {
      name: 'Properties',
      members: { 'pose.y': { kind: 'number', name: 'Y', description: 'y', default: 0, control: 'slider', min: 0, max: 100 } },
    },
  },
];

describe('SelectionPanel over a selection handed in from outside the scene', () => {
  it('draws locked nodes read-only', () => {
    const scene = makeScene();
    scene.setLocked(asNodeId('a'), true);
    render(<SelectionPanel scene={scene} selection={selectionOf(['a'])} properties={properties} routing={routing} />);
    expect(screen.getByRole('slider')).toHaveAttribute('aria-readonly', 'true');
  });

  it('leaves the controls editable while any selected node is unlocked', () => {
    const scene = makeScene();
    scene.setLocked(asNodeId('a'), true);
    render(<SelectionPanel scene={scene} selection={selectionOf(['a', 'b'])} properties={properties} routing={routing} />);
    expect(screen.getByRole('slider')).not.toHaveAttribute('aria-readonly');
  });
});
