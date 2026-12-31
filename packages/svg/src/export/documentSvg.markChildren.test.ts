/** A mark written as a group of its own, with children, through `exportDocumentSvg` and back. */
import { describe, expect, it } from 'vitest';
import {
  PATH_EFFECT_DERIVATIONS, pathEffectNode, registerNodeShape, type NodeShapeEntry, type RectPose,
} from '@weasel-js/core';
import { translate, rectPath } from '@weasel-js/geom';
import { solidFill } from '@weasel-js/paint';
import { contentOf, id, pagedScene, reopened, saved, type DocScene, type DocSpec } from '../testing/documentScene';

const PAGES = [{ id: 'p1', width: 400, height: 400 }];
const box = (nodeId: string, extra: Partial<DocSpec> = {}): DocSpec => ({
  id: id(nodeId), kind: 'mark', layer: 'main', parent: null,
  pose: { x: 10, y: 10, width: 20, height: 20 }, data: { path: rectPath(0, 0, 20, 20), fill: solidFill('#ff0000'), label: nodeId }, ...extra,
});
const framed = (data: Record<string, unknown> = {}, extra: Partial<DocSpec> = {}): DocSpec => box('t', {
  pose: { x: 5, y: 5, width: 120, height: 60 }, data: { text: 'Hi', fill: solidFill('#000000'), background: solidFill('#ffee00'), label: 't', ...data }, ...extra,
});
const KID = box('k', { parent: id('t') });
const named = (scene: DocScene, label: string) => contentOf(scene).filter((n) => n!.data?.label === label);
const reopen = async (...specs: DocSpec[]) => reopened(await saved(pagedScene(PAGES, specs)));

describe('a framed text with a child, reopened', () => {
  it.each([
    ['plain', {}], ['that clips its text', { overflow: 'clip' }], ['with a shadow', { shadow: { x: 2, y: 3, blur: 6, alpha: 0.4 } }],
    ['with a hard shadow', { shadow: { x: 2, y: 3, blur: 0, alpha: 0.4 } }],
  ])('is one text holding the child: %s', async (_name, data) => {
    const back = await reopen(framed(data), KID);
    expect(contentOf(back)).toHaveLength(2);
    const [text] = named(back, 't');
    expect(text!.data).toMatchObject({ text: 'Hi', ...data });
    expect(text!.pose).toMatchObject({ width: 120, height: 60 });
    expect(named(back, 'k')[0]!.parent).toBe(text!.id);
  });

  it('keeps the clip it puts on the child', async () => {
    const back = await reopen(framed({}, { clip: 'outline' }), KID);
    expect(named(back, 't')[0]).toMatchObject({ clip: 'outline', data: { text: 'Hi' } });
    expect(named(back, 'k')[0]!.parent).toBe(named(back, 't')[0]!.id);
  });

  it('holds the copies of its child as well', async () => {
    const back = await reopen(framed({}, { copiesFromPose: () => [translate(200, 0)] }), KID);
    const [text] = named(back, 't');
    const kids = named(back, 'k');
    expect(kids).toHaveLength(2);
    const under = (nodeId: string | null | undefined): boolean => nodeId != null && (nodeId === text!.id || under(back.get(id(nodeId))?.parent));
    expect(kids.every((k) => under(k!.parent))).toBe(true);
  });
});

it('a mark a painter draws in parts reopens as a group holding its child', async () => {
  const parts: NodeShapeEntry<unknown, RectPose> = {
    id: 'test:parts', matches: (n) => (n.data as { parts?: boolean } | undefined)?.parts === true,
    paint: (_n, p) => [0, 30].map((dx) => ({ kind: 'path' as const, path: rectPath(p.x + dx, p.y, 10, 10), fill: solidFill('#00ff00') })),
  };
  const dispose = registerNodeShape(parts as never);
  try {
    const back = await reopen(box('t', { data: { parts: true, label: 't' } }), KID);
    const [group] = named(back, 't');
    expect(group!.kind).toBe('group');
    expect(named(back, 'k')[0]!.parent).toBe(group!.id);
  } finally {
    dispose();
  }
});

it('a path effect with a child reopens live, the child under it', async () => {
  const fx = { ...pathEffectNode({ kind: 'tween', steps: 3 }, ['a', 'b'].map(id), 'main', PATH_EFFECT_DERIVATIONS), id: id('t'), parent: null } as DocSpec;
  const back = await reopen(box('a'), { ...fx, data: { ...fx.data, label: 't' } }, box('b', { pose: { x: 300, y: 10, width: 20, height: 20 } }), KID);
  const [effect] = named(back, 't');
  expect(effect!.data.pathEffect).toEqual({ kind: 'tween', steps: 3 });
  expect(back.childrenOf(effect!.id)).toEqual([named(back, 'k')[0]!.id]);
  expect(contentOf(back)).toHaveLength(4);
});
