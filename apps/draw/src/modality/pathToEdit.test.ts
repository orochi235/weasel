/** Which node Enter opens in path-edit, from what is selected. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  asNodeId, createScene, PATH_EFFECT_DERIVATIONS, pathEffectNode, registerNodeShape, withPathEffectsRegistry,
} from '@weasel-js/core';
import { pathFromD } from '@weasel-js/geom';
import { TEXT_PAINTER } from '@weasel-js/text-tools';
import type { DrawScene } from '../drawDocument';
import { pathToEdit } from './useCanvasModes';

function scene(hideSources: boolean): DrawScene {
  return createScene({
    systemLayers: [{ id: 'default' }],
    registry: withPathEffectsRegistry(),
    initial: [
      { id: asNodeId('t'), kind: 'mark', layer: 'default', pose: { x: 0, y: 0, width: 80, height: 20 }, data: { text: 'Hi' } },
      { id: asNodeId('p'), kind: 'mark', layer: 'default', pose: { x: 0, y: 50, width: 100, height: 1 }, data: { path: pathFromD('M0 50 L100 50') } },
      { ...pathEffectNode({ kind: 'textAlong', ...(hideSources ? { hideSources } : {}) }, [asNodeId('t'), asNodeId('p')], 'default', PATH_EFFECT_DERIVATIONS), id: asNodeId('fx') },
    ],
  } as never) as unknown as DrawScene;
}

// Draw registers the text painter when its document module loads; without it a text mark reads as a plain rect.
let releaseText: () => void;
beforeAll(() => { releaseText = registerNodeShape(TEXT_PAINTER); });
afterAll(() => releaseText());

function shapes(): DrawScene {
  return createScene({
    systemLayers: [{ id: 'default' }],
    initial: [
      { id: asNodeId('r'), kind: 'mark', layer: 'default', pose: { x: 0, y: 0, width: 40, height: 30 }, data: {} },
      { id: asNodeId('g'), kind: 'mark', layer: 'default', data: {}, pose: pathFromD('M0 0 L10 0 L5 8 Z') },
    ],
  } as never) as unknown as DrawScene;
}

describe('pathToEdit', () => {
  it('opens a plain mark drawn from its rect pose, and one with a polygon pose', () => {
    expect(pathToEdit(shapes(), ['r'])).toBe('r');
    expect(pathToEdit(shapes(), ['g'])).toBe('g');
  });

  it('opens nothing for a locked plain mark', () => {
    const s = shapes();
    s.setLocked(asNodeId('r'), true);
    expect(pathToEdit(s, ['r'])).toBeNull();
  });

  it('opens a selected path itself', () => {
    expect(pathToEdit(scene(true), ['p'])).toBe('p');
  });

  it('opens the path a selected effect hides', () => {
    expect(pathToEdit(scene(true), ['fx'])).toBe('p');
  });

  it('opens nothing for an effect whose path is in view, or for text', () => {
    expect(pathToEdit(scene(false), ['fx'])).toBeNull();
    expect(pathToEdit(scene(true), ['t'])).toBeNull();
  });

  it('opens nothing for an effect whose hidden path is locked', () => {
    const s = scene(true);
    s.setLocked(asNodeId('p'), true);
    expect(pathToEdit(s, ['fx'])).toBeNull();
  });

  it('opens nothing for several selected', () => {
    expect(pathToEdit(scene(true), ['p', 'fx'])).toBeNull();
  });
});
