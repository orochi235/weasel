import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { SelectionApi } from '@weasel-js/routing';
import { IDENTITY_POSE_COMPOSITION, asNodeId, createScene, type NodePropertiesEntry, type NodeRoutingEntry } from '@weasel-js/core';
import type { PrefLeaf } from '@weasel-js/prefs';
import { useDisabled } from '@weasel-js/ui/components/Disabled';
import { SelectionPanel } from './SelectionPanel';

afterEach(cleanup);

interface Data { kind: string; [field: string]: unknown }

const routing: NodeRoutingEntry[] = [{ name: 'thing', matches: (d) => (d as Data)?.kind === 'thing' }];

const stroke = {
  kind: 'object',
  name: 'Stroke',
  description: '',
  default: { on: false, width: 1 },
  enableIf: { path: 'data.stroke.on' },
  children: {
    on: { kind: 'boolean', name: 'Stroke on', description: '', default: false },
    width: { kind: 'number', name: 'Width', description: '', default: 1 },
  },
} as PrefLeaf;

describe("an object leaf its own enableIf turns off, in SelectionPanel", () => {
  it('turns back on from its own switch, with its other fields held', () => {
    const scene = createScene<Data, 'default', Record<string, number>>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'default' }] });
    scene.add({ id: asNodeId('a'), kind: 'mark', layer: 'default', pose: {}, data: { kind: 'thing', stroke: { on: false, width: 1 } } });
    const properties: NodePropertiesEntry[] = [{ name: 'thing', schema: { name: 'Properties', members: { 'data.stroke': stroke } } }];
    render(<SelectionPanel scene={scene} selection={{ current: ['a'] } as unknown as SelectionApi} properties={properties} routing={routing} />);
    const on = screen.getByRole('switch', { name: 'Stroke on' });
    expect(on).toBeEnabled();
    expect(screen.getByLabelText('Width')).toBeDisabled();
    fireEvent.click(on);
    expect(scene.get(asNodeId('a'))?.data.stroke).toEqual({ on: true, width: 1 });
  });

  it('turns a nested object back on from its own switch, inside a field row of the object holding it', () => {
    const scene = createScene<Data, 'default', Record<string, number>>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'default' }] });
    scene.add({ id: asNodeId('a'), kind: 'mark', layer: 'default', pose: {}, data: { kind: 'thing', look: { stroke: { on: false, width: 1 } } } });
    const nested = { ...stroke, enableIf: { path: 'data.look.stroke.on' } } as PrefLeaf;
    const look = { kind: 'object', name: 'Look', description: '', default: {}, children: { stroke: nested } } as PrefLeaf;
    const properties: NodePropertiesEntry[] = [{ name: 'thing', schema: { name: 'Properties', members: { 'data.look': look } } }];
    render(<SelectionPanel scene={scene} selection={{ current: ['a'] } as unknown as SelectionApi} properties={properties} routing={routing} />);
    expect(screen.getByRole('switch', { name: 'Stroke on' })).toBeEnabled();
    expect(screen.getByLabelText('Width')).toBeDisabled();
  });
});

describe('an object leaf its own enableIf turns off, paired with a disabled control, in SelectionPanel', () => {
  // A control drawn by a renderer that reads the row's disabled scope rather than its own context.
  function Probe() {
    return <span>{useDisabled().disabled ? 'held' : 'free'}</span>;
  }
  const size = { kind: 'number', name: 'Size', description: '', default: 1, enableIf: { path: 'data.sizeOn' } } as PrefLeaf;

  function setup(members: Record<string, PrefLeaf>, data: Record<string, unknown>, renderers?: Record<string, () => ReactNode>) {
    const scene = createScene<Data, 'default', Record<string, number>>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'default' }] });
    scene.add({ id: asNodeId('a'), kind: 'mark', layer: 'default', pose: {}, data: { kind: 'thing', sizeOn: false, size: 1, ...data } });
    const properties: NodePropertiesEntry[] = [{ name: 'thing', schema: { name: 'Properties', members } }];
    render(<SelectionPanel scene={scene} selection={{ current: ['a'] } as unknown as SelectionApi} properties={properties} routing={routing} renderers={renderers} />);
  }

  it('leaves the object its own switch at section level, and holds the scalar', () => {
    setup({ 'data.stroke': { ...stroke, pair: { with: 'data.size' } } as PrefLeaf, 'data.size': size }, { stroke: { on: false, width: 1 } });
    expect(screen.getByRole('switch', { name: 'Stroke on' })).toBeEnabled();
    expect(screen.getByLabelText('Width')).toBeDisabled();
    expect(screen.getByLabelText(/Size/)).toBeDisabled();
  });

  it('holds a scalar a renderer draws from the row scope, beside the object', () => {
    setup({ 'data.stroke': { ...stroke, pair: { with: 'data.size' } } as PrefLeaf, 'data.size': size }, { stroke: { on: false, width: 1 } }, { 'data.size': () => <Probe /> });
    expect(screen.getByRole('switch', { name: 'Stroke on' })).toBeEnabled();
    expect(screen.getByText('held')).toBeInTheDocument();
  });

  it('leaves a nested object its own switch inside an object leaf, and holds the scalar beside it', () => {
    const inner = { ...stroke, enableIf: { path: 'data.look.stroke.on' }, pair: { with: 'data.look.size' } } as PrefLeaf;
    const look = { kind: 'object', name: 'Look', description: '', default: {}, children: { stroke: inner, size: { ...size, enableIf: { path: 'data.sizeOn' } } } } as PrefLeaf;
    setup({ 'data.look': look }, { look: { stroke: { on: false, width: 1 }, size: 1 } }, { 'data.look.size': () => <Probe /> });
    expect(screen.getByRole('switch', { name: 'Stroke on' })).toBeEnabled();
    expect(screen.getByLabelText('Width')).toBeDisabled();
    expect(screen.getByText('held')).toBeInTheDocument();
  });
});
