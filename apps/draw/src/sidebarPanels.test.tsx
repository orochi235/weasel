import { describe, expect, it } from 'vitest';
import { act, screen } from '@testing-library/react';
import { asNodeId, createScene, type PathEffect } from '@weasel-js/core';
import { createMeasurements } from '@weasel-js/measure';
import { useState, type ReactElement } from 'react';
import { ANNOTATION_LAYER, DRAW_LAYERS, type WeaselDrawData, type WeaselDrawLayer, type WeaselDrawPose } from './drawDocument';
import { backgroundHex, HistoryEntries, SelectionProperties } from './sidebarPanels';
import { SurfaceHostContext } from './surfaces/hostContext';
import type { SidebarHost } from './surfaces/types';
import { renderWithIcons } from './testIcons';
import { useSelection } from '@weasel-js/editing';

const EFFECTS: [PathEffect['kind'], string][] = [
  ['textAlong', 'Text Along Path'],
  ['tween', 'Tween'],
  ['bendAlong', 'Bend Along Path'],
  ['repeatAlong', 'Repeat Along Path'],
  ['roughen', 'Roughen'],
  ['zigzag', 'Zigzag'],
  ['puckerBloat', 'Pucker & Bloat'],
];

function makeScene(kind: PathEffect['kind']) {
  const scene = createScene<WeaselDrawData, WeaselDrawLayer, WeaselDrawPose>({ systemLayers: DRAW_LAYERS });
  scene.add({
    id: asNodeId('fx'), kind: 'mark', layer: 'default', pose: { x: 0, y: 0, width: 10, height: 10 },
    data: { pathEffect: { kind } as PathEffect },
  });
  return scene;
}

function Host({ scene, children }: { scene: ReturnType<typeof makeScene>; children: ReactElement }) {
  const selection = useSelection({ mode: 'multiple', scene, initial: [asNodeId('fx')] });
  const host: SidebarHost = {
    scene, selection, measurements: useState(() => createMeasurements({ layer: ANNOTATION_LAYER }))[0],
    filename: '', setFilename: () => {}, backgroundColor: '#ffffff', setBackgroundColor: () => {},
    paperSize: 'letter' as never, setPaperSize: () => {}, docSelected: false, setDocSelected: () => {},
    filletSelection: { editingId: () => null, selectedAnchors: () => new Set(), subscribe: () => () => {} },
    simplifyTolerance: 1, setSimplifyTolerance: () => {},
  };
  return <SurfaceHostContext.Provider value={host}>{children}</SurfaceHostContext.Provider>;
}

describe('SelectionProperties on a path-effect node', () => {
  it.each(EFFECTS)('titles a %s node by its effect', (kind, title) => {
    renderWithIcons(<Host scene={makeScene(kind)}><SelectionProperties /></Host>);
    expect(screen.getByText(title)).toBeTruthy();
    expect(screen.queryByText('Unknown')).toBeNull();
  });
});

describe('HistoryEntries', () => {
  it('holds its rows while a journal is open, and frees them when it closes', () => {
    const scene = makeScene('tween');
    renderWithIcons(<Host scene={scene}><HistoryEntries /></Host>);
    const held = () => screen.getByRole('option', { name: 'Initial' }).getAttribute('aria-disabled');
    expect(held()).toBeNull();
    let journal!: ReturnType<typeof scene.history.beginJournal>;
    act(() => { journal = scene.history.beginJournal({ label: 'Mode' }); });
    expect(held()).toBe('true');
    act(() => journal.cancel());
    expect(held()).toBeNull();
    act(() => { journal = scene.history.beginJournal({ label: 'Mode' }); });
    act(() => journal.commit());
    expect(held()).toBeNull();
  });
});

describe('backgroundHex', () => {
  it('converts a CSS color to the #rrggbbaa the background field holds, rather than showing black', () => {
    expect(backgroundHex('white')).toBe('#ffffffff');
    expect(backgroundHex('rgb(255, 0, 0)')).toBe('#ff0000ff');
    expect(backgroundHex('transparent')).toBe('#00000000');
    expect(backgroundHex('#abc')).toBe('#aabbccff');
  });

  it('shows a color it cannot read as the default white', () => {
    expect(backgroundHex('not a color')).toBe('#ffffffff');
  });
});
