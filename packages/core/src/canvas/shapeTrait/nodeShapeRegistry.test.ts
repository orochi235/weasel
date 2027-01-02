/** A scene's painters answer for it alone, ahead of the default's, and leave when released. */
import { describe, expect, it } from 'vitest';
import { createScene } from 'core/scene/scene';
import { documentOf } from 'core/scene/saving/documentOf';
import { createEditingSession, readingWith } from 'core/scene/sessions/editingSession';
import { asNodeId } from 'core/scene/types';
import { findNodeShape, findShapeSilhouette, nodeShapeEntries, registerNodeShape, shapeCoversPoint } from './NodeShape';
import { createNodeShapes, defaultNodeShapes, nodeShapesOf, resetNodeShapesForTests, scopedShapeClaims } from './nodeShapeRegistry';
import type { NodeShapeEntry } from './nodeShapeTypes';
import { nodeMemoSlotCount } from 'core/scene/nodeState/nodeMemo';
import { pathFromD } from '@weasel-js/geom';

const isGem = (data: unknown) => typeof data === 'object' && data !== null && 'gem' in data;
const diamond = pathFromD('M50 0 L100 50 L50 100 L0 50 Z');
const gem: NodeShapeEntry = { id: 'test:gem', matches: (n) => isGem(n.data), paint: () => [], silhouette: () => diamond };
const node = { id: asNodeId('g'), kind: 'mark', layer: 'default', pose: { x: 0, y: 0, width: 100, height: 100 }, data: { gem: {} } } as never;

describe('scene-scoped node shapes', () => {
  it("answers a reading of a scene through other overrides with the scene's painters, as a worker's color sample reads", () => {
    const a = createScene({ systemLayers: [{ id: 'default' }] });
    const release = nodeShapesOf(a).register(gem);
    expect(findNodeShape(node, nodeShapesOf(readingWith(a, { ...a.overrides })))).toBe(gem);
    release();
  });

  it("resolves a scene's own painter for that scene only", () => {
    const a = createScene({ systemLayers: [{ id: 'default' }] });
    const b = createScene({ systemLayers: [{ id: 'default' }] });
    const release = nodeShapesOf(a).register(gem);
    expect(findNodeShape(node, nodeShapesOf(a))).toBe(gem);
    expect(findNodeShape(node, nodeShapesOf(b))?.id).toBe('kit:rect-fallback');
    expect(findNodeShape(node)?.id).toBe('kit:rect-fallback');
    expect(shapeCoversPoint(node, (node as { pose: unknown }).pose, 3, 97, { shapes: nodeShapesOf(a) })).toBe(false);
    expect(shapeCoversPoint(node, (node as { pose: unknown }).pose, 3, 97, { shapes: nodeShapesOf(b) })).toBe(true);
    expect(findShapeSilhouette(node, (node as { pose: unknown }).pose, { shapes: nodeShapesOf(a) })).not.toBeNull();
    expect(scopedShapeClaims(node)).toBe(true);
    release();
    expect(findNodeShape(node, nodeShapesOf(a))?.id).toBe('kit:rect-fallback');
    expect(scopedShapeClaims(node)).toBe(false);
  });

  it('keeps a painter registered twice until both registrations are released', () => {
    const shapes = createNodeShapes();
    const one = shapes.register(gem);
    const two = shapes.register(gem);
    one();
    expect(findNodeShape(node, shapes)).toBe(gem);
    two();
    expect(findNodeShape(node, shapes)).not.toBe(gem);
  });

  it('throws when a different painter takes an id the registry holds, unless it replaces', () => {
    const shapes = createNodeShapes();
    const first = shapes.register(gem);
    const stale: NodeShapeEntry = { ...gem, silhouette: () => null };
    expect(() => shapes.register(stale)).toThrow(/node shape "test:gem" is already registered with a different value/);
    createNodeShapes().register(stale)();
    const fresh: NodeShapeEntry = { ...gem };
    const second = shapes.register(fresh, { replace: true });
    expect(findNodeShape(node, shapes)).toBe(fresh);
    first();
    expect(findNodeShape(node, shapes)).toBe(fresh);
    second();
    expect(findNodeShape(node, shapes)).not.toBe(fresh);
  });

  it("puts a scene's normal painters after the built-ins and its high ones ahead of the default's", () => {
    const shapes = createNodeShapes();
    const high: NodeShapeEntry = { ...gem, id: 'test:high' };
    const offHigh = shapes.register(high, { priority: 'high' });
    const offGlobal = registerNodeShape({ ...gem, id: 'test:global-high' }, { priority: 'high' });
    const offNormal = shapes.register(gem);
    const ids = nodeShapeEntries(shapes).map((e) => e.id);
    expect(ids.indexOf('test:high')).toBeLessThan(ids.indexOf('test:global-high'));
    expect(ids.indexOf('kit:text')).toBeLessThan(ids.indexOf('test:gem'));
    expect(ids.at(-1)).toBe('kit:rect-fallback');
    expect(nodeShapeEntries(defaultNodeShapes).map((e) => e.id)).not.toContain('test:high');
    offHigh(); offGlobal(); offNormal();
  });

  it("paints the scene's document reading and every editing session over it with its painters", () => {
    const scene = createScene({ systemLayers: [{ id: 'default' }] });
    const session = createEditingSession(scene);
    const release = nodeShapesOf(session).register(gem);
    expect(nodeShapesOf(scene)).toBe(nodeShapesOf(session));
    expect(findNodeShape(node, nodeShapesOf(documentOf(scene)))).toBe(gem);
    expect(findNodeShape(node, nodeShapesOf(documentOf(session)))).toBe(gem);
    release();
  });

  it('refuses a painter under a built-in id in the default registry unless it replaces it', () => {
    const impostor: NodeShapeEntry = { id: 'kit:rect-fallback', matches: () => true, paint: () => [] };
    expect(() => registerNodeShape(impostor)).toThrow(/kit:rect-fallback/);
    expect(findNodeShape(node)?.id).toBe('kit:rect-fallback');
    expect(findNodeShape(node)).not.toBe(impostor);
  });

  it('leaves the built-ins to every other registry when a parentless one replaces one', () => {
    const shapes = createNodeShapes({ parent: null });
    const builtIn = findNodeShape(node);
    const own: NodeShapeEntry = { id: 'kit:rect-fallback', matches: (n) => isGem(n.data), paint: () => [] };
    const release = shapes.register(own, { replace: true });
    expect(findNodeShape(node, shapes)).toBe(own);
    expect(findNodeShape(node)).toBe(builtIn);
    expect(findNodeShape(node, nodeShapesOf(createScene({ systemLayers: [{ id: 'default' }] })))).toBe(builtIn);
    expect(scopedShapeClaims(node)).toBe(true);
    release();
    expect(findNodeShape(node, shapes)).toBe(builtIn);
    expect(findNodeShape(node)).toBe(builtIn);
    expect(scopedShapeClaims(node)).toBe(false);
  });

  it('forgets the painters resetNodeShapesForTests removes, in lookups already made', () => {
    registerNodeShape(gem);
    expect(defaultNodeShapes.entries()).toContain(gem);
    resetNodeShapesForTests();
    expect(defaultNodeShapes.entries()).not.toContain(gem);
    expect(findNodeShape(node)?.id).toBe('kit:rect-fallback');
  });
});

it('keeps shared built-ins while the default registry replaces one', () => {
  const independent = createNodeShapes({ parent: null });
  const builtIn = defaultNodeShapes.entries().find((entry) => entry.id === 'kit:image');
  const replacement = { ...gem, id: 'kit:image' };
  const release = registerNodeShape(replacement, { replace: true });
  try {
    expect(defaultNodeShapes.entries()).toContain(replacement);
    expect(defaultNodeShapes.entries()).not.toContain(builtIn);
    expect(independent.entries()).toContain(builtIn);
    expect(independent.entries()).not.toContain(replacement);
  } finally {
    release();
  }
  expect(defaultNodeShapes.entries()).toContain(builtIn);
  expect(independent.entries()).toContain(builtIn);
});

it('rejects a parent without the registry state installed by the factory', () => {
  const { parent, register, entries } = defaultNodeShapes;
  const wrapper = { parent, register, entries };
  expect(() => {
    // @ts-expect-error Only registries made by the factory are valid parents.
    createNodeShapes({ parent: wrapper });
  }).toThrow('parent must be a NodeShapes registry');
});

it('keeps temporary registry memo slots off a long-lived node', () => {
  const pose = (node as { pose: unknown }).pose;
  const before = nodeMemoSlotCount(node);
  for (let i = 0; i < 20; i++) {
    const registry = createNodeShapes({ parent: null });
    findNodeShape(node, registry);
    findShapeSilhouette(node, pose, { shapes: registry });
  }
  expect(nodeMemoSlotCount(node)).toBe(before);
});
