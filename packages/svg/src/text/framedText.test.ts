import { describe, it, expect } from 'vitest';
import { boundsOfPath, transformPath } from '@weasel-js/core';
import { solid } from '@weasel-js/paint';
import { svgLeafFromKit, type SvgKitLeafData } from '../export/fromKit';
import { textShadowFromKit } from '../export/kitLeaf';
import { parseSvg } from '../read/parse';
import { serializeSvg } from '../write/serialize';
import type { SvgGroupNode, SvgNode, SvgPathNode } from '../types';
import { svgNodesToKitDrafts } from '../unpack/unpack';

const BOX = { x: 10, y: 20, width: 160, height: 120 };
const NS = { wd: 'https://example.test/wd' };

const NOTE: SvgKitLeafData = {
  text: 'hello', background: { paint: solid('#fff1a6') }, padding: 12, overflow: 'clip',
  fill: { paint: solid('#202020') }, edge: { width: 1, shade: 0.2 }, shadow: { x: 0, y: 2, blur: 6, alpha: 0.2 },
};

/** `data` written as a leaf, its group tagged `wd:role="note"`, through a file and back. */
function throughFile(data: SvgKitLeafData) {
  const node = svgLeafFromKit(data, BOX)!;
  node.meta = { wd: { attrs: { role: 'note' } } };
  return parseSvg(serializeSvg([node], { namespaces: NS }), { namespaces: NS });
}

describe('svgNodesToKitDrafts on a text node with a background', () => {
  it('reads a text node with a background back as one text leaf, shadow and edge included', () => {
    let id = 0;
    const drafts = svgNodesToKitDrafts(throughFile(NOTE), () => `n${id++}`);
    expect(drafts).toHaveLength(1);
    const [note] = drafts;
    expect(note).toMatchObject({ kind: 'mark', pose: BOX });
    expect(note!.data).toMatchObject({
      text: 'hello', padding: 12, overflow: 'clip',
      background: { paint: { color: '#fff1a6' } },
    });
  });

  it('reads one with no edge, shadow or clip the same way', () => {
    const drafts = svgNodesToKitDrafts(throughFile({ text: 'hi', background: { paint: solid('#c8ecff') }, padding: 4 }), String);
    expect(drafts).toHaveLength(1);
    expect(drafts[0]!.data).toMatchObject({ text: 'hi', padding: 4, background: { paint: { color: '#c8ecff' } } });
    expect(drafts[0]!.data).not.toHaveProperty('overflow');
  });

  it('reads a clipping text with no background back as the one text, with its group\'s metadata', () => {
    const seen: unknown[] = [];
    const drafts = svgNodesToKitDrafts(throughFile({ text: 'cut', padding: 4, overflow: 'clip' }), String, {
      leaf: (_id, draft, source) => { seen.push(source.kind, source.meta?.wd?.attrs?.role); return draft.data; },
    });
    expect(drafts).toHaveLength(1);
    expect(drafts[0]).toMatchObject({ kind: 'mark', pose: BOX, data: { text: 'cut', padding: 4, overflow: 'clip' } });
    expect(drafts[0]!.data).not.toHaveProperty('background');
    expect(seen).toEqual(['text', 'note']);
  });

  it('reads one inside a group that states a fill and a stroke as the one text', () => {
    const around: SvgGroupNode = {
      kind: 'group', children: [svgLeafFromKit(NOTE, BOX)!], fill: { kind: 'solid', color: '#123456' },
      stroke: { paint: { kind: 'solid', color: '#654321' }, width: 2 },
    };
    const drafts = svgNodesToKitDrafts(parseSvg(serializeSvg([around])), String);
    expect(drafts.map((d) => d.kind)).toEqual(['group', 'mark']);
    expect(drafts[1]!.data).toMatchObject({ text: 'hello', padding: 12, overflow: 'clip' });
  });

  it('hands leaf the text with the group\'s metadata', () => {
    const seen: unknown[] = [];
    svgNodesToKitDrafts(throughFile(NOTE), String, {
      leaf: (_id, draft, source) => { seen.push(source.kind, source.meta?.wd?.attrs?.role); return draft.data; },
    });
    expect(seen).toEqual(['text', 'note']);
  });

  it('marks the group it writes, and reads a marked group of another shape as the group it is', () => {
    expect(serializeSvg([svgLeafFromKit(NOTE, BOX)!])).toContain('data-weasel-text-frame="true"');
    let id = 0;
    const other = parseSvg(serializeSvg([{
      kind: 'group', textFrame: true,
      children: [{ kind: 'path', path: { kind: 'rect', ...BOX }, fill: { kind: 'solid', color: '#ff0000' } }],
    }], { namespaces: NS }), { namespaces: NS });
    expect(svgNodesToKitDrafts(other, () => `m${id++}`).map((d) => d.kind)).toEqual(['group', 'mark']);
  });
});

describe('svgLeafFromKit on a text node with a shadow and an edge', () => {
  const data: SvgKitLeafData = {
    text: 'a', background: { paint: solid('#ffffff') }, edge: { width: 4, shade: 0.2 }, shadow: { x: 4, y: 6, blur: 0, alpha: 0.5 },
  };
  type Parts = { children: [{ children: { opacity?: number; children: [SvgPathNode] }[] }, { children: [SvgPathNode, SvgPathNode] }] };

  it('writes the shadow where it falls and the edge inside the box, as the canvas draws them', () => {
    const [shadow, framed] = (svgLeafFromKit(data, BOX) as unknown as Parts).children;
    expect(boundsOfPath(shadow.children[0]!.children[0].path)).toMatchObject({ x: 14, y: 26, width: 160, height: 120 });
    expect(framed.children[1].path).toEqual({ kind: 'rect', x: 12, y: 22, width: 156, height: 116 });
  });

  it('turns the shadow about the box center under a rotation', () => {
    const [shadow] = (svgLeafFromKit(data, { ...BOX, rotation: Math.PI / 2 }) as unknown as Parts).children;
    const b = boundsOfPath(shadow.children[0]!.children[0].path);
    // The box center is (90, 80); the (4, 6) offset turns to (-6, 4).
    expect(b.x + b.width / 2).toBeCloseTo(84, 4);
    expect(b.y + b.height / 2).toBeCloseTo(84, 4);
  });
});

describe('svgNodesToKitDrafts on a framed text group something has edited', () => {
  const SHADOWED: SvgKitLeafData = { text: 'hello', fill: { paint: solid('#202020') }, background: { paint: solid('#fff1a6') }, shadow: { x: 0, y: 2, blur: 0, alpha: 0.5 } };
  const ICON: SvgNode = { kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 4, height: 4 }, fill: { kind: 'solid', color: '#00ff00' } };
  /** `data` written as a leaf, changed by `edit`, then through a file and drafted. */
  const draftsOf = (data: SvgKitLeafData, edit: (g: SvgGroupNode) => void) => {
    const g = svgLeafFromKit(data, BOX) as SvgGroupNode;
    edit(g);
    let id = 0;
    return svgNodesToKitDrafts(parseSvg(serializeSvg([g])), () => `e${id++}`);
  };
  const inner = (g: SvgGroupNode) => g.children[1] as SvgGroupNode;
  const textOf = (drafts: ReturnType<typeof draftsOf>) => drafts.find((d) => (d.data as SvgKitLeafData).text === 'hello')!;
  const fillOpacity = (d: { data: unknown }) => ((d.data as SvgKitLeafData).fill as { paint: { opacity?: number } }).paint.opacity;

  it('still reads the unedited group as one text', () => {
    expect(draftsOf(SHADOWED, () => {})).toHaveLength(1);
  });

  it('preserves a small clip edit on text with a large shadow', () => {
    const data: SvgKitLeafData = { ...NOTE, shadow: { x: 0, y: 2, blur: 20000, alpha: 0.2 } };
    expect(draftsOf(data, () => {})).toHaveLength(1);
    expect(draftsOf(data, (g) => {
      const frame = inner(g);
      frame.clip = transformPath(frame.clip!, [1, 0, 0, 1, 0, 0.001]);
    })[0]?.kind).toBe('group');
  });

  it('applies an opacity set on the inner group to its box and text', () => {
    const drafts = draftsOf(SHADOWED, (g) => { inner(g).opacity = 0.5; });
    expect(drafts.length).toBeGreaterThan(1);
    expect(fillOpacity(textOf(drafts))).toBeCloseTo(0.5);
  });

  it('applies an opacity set on the text, or on the box, to that part alone', () => {
    const text = draftsOf({ text: 'hello', fill: { paint: solid('#202020') }, background: { paint: solid('#fff1a6') } }, (g) => { g.children[1]!.opacity = 0.5; });
    expect(text.length).toBeGreaterThan(1);
    expect(fillOpacity(textOf(text))).toBeCloseTo(0.5);
    const box = draftsOf({ text: 'hello', fill: { paint: solid('#202020') }, background: { paint: solid('#fff1a6') } }, (g) => { g.children[0]!.opacity = 0.5; });
    expect(box.length).toBeGreaterThan(1);
    expect(fillOpacity(textOf(box))).toBeUndefined();
  });

  it('keeps icons added before the inner group', () => {
    const drafts = draftsOf({ text: 'hello', fill: { paint: solid('#202020') }, background: { paint: solid('#fff1a6') } }, (g) => {
      const framed: SvgGroupNode = { kind: 'group', children: g.children };
      g.children = [{ kind: 'group', children: [ICON] }, framed];
    });
    expect(drafts.some((d) => (d.data as SvgKitLeafData).fill && JSON.stringify(d.data).includes('#00ff00'))).toBe(true);
    expect(textOf(drafts)).toBeDefined();
  });

  it('keeps icons that replace the shadow', () => {
    const drafts = draftsOf(SHADOWED, (g) => { (g.children[0] as SvgGroupNode).children = [ICON]; });
    expect(drafts.some((d) => JSON.stringify(d.data).includes('#00ff00'))).toBe(true);
    expect(textOf(drafts)).toBeDefined();
  });

  it('still reads an opacity on the marked group itself as the text\'s', () => {
    const drafts = draftsOf(SHADOWED, (g) => { g.opacity = 0.5; });
    expect(drafts).toHaveLength(1);
    expect(fillOpacity(drafts[0]!)).toBeCloseTo(0.5);
  });
});

describe('svgNodesToKitDrafts on a framed text whose parts no longer draw as written', () => {
  const PLAIN: SvgKitLeafData = { text: 'hello', fill: { paint: solid('#202020') }, background: { paint: solid('#fff1a6') } };
  const draftsOf = (data: SvgKitLeafData, edit: (g: SvgGroupNode) => void, keepHidden = false) => {
    const g = svgLeafFromKit(data, BOX) as SvgGroupNode;
    edit(g);
    let id = 0;
    return svgNodesToKitDrafts(parseSvg(serializeSvg([g], { namespaces: NS }), { keepHidden, namespaces: NS }), () => `e${id++}`);
  };
  const framedOf = (g: SvgGroupNode) => (g.children.length === 2 && g.children[0]!.kind === 'group' ? g.children[1] as SvgGroupNode : g);
  const boxOf = (g: SvgGroupNode) => framedOf(g).children[0] as SvgPathNode;

  it('carries the shadow and edge an unedited frame draws when its metadata states none', () => {
    const drafts = draftsOf(NOTE, () => {});
    expect(drafts).toHaveLength(1);
    const data = drafts[0]!.data as SvgKitLeafData;
    expect(data.shadow).toMatchObject({ x: expect.closeTo(0, 4), y: expect.closeTo(2, 4), blur: expect.closeTo(6, 4), alpha: expect.closeTo(0.2, 4) });
    expect(data.edge).toMatchObject({ width: expect.closeTo(1, 6), shade: expect.closeTo(0.2, 2) });
  });

  it('reads one whose blurred shadow was written with the alpha on each layer', () => {
    const drafts = draftsOf(NOTE, (g) => { g.children[0] = textShadowFromKit(NOTE, BOX, true); });
    expect(drafts).toHaveLength(1);
    expect((drafts[0]!.data as SvgKitLeafData).shadow).toMatchObject({ blur: expect.closeTo(6, 4), alpha: expect.closeTo(0.2, 4) });
  });

  it('keeps a shadow whose layer was given an opacity of its own as drawn', () => {
    const drafts = draftsOf({ ...PLAIN, shadow: { x: 0, y: 2, blur: 0, alpha: 0.5 } }, (g) => { (g.children[0] as SvgGroupNode).children[0]!.opacity = 0.3; });
    expect(drafts.length).toBeGreaterThan(1);
  });

  it('keeps a shadow whose layer was recolored as drawn', () => {
    const drafts = draftsOf({ ...PLAIN, shadow: { x: 0, y: 2, blur: 0, alpha: 0.5 } }, (g) => {
      ((g.children[0] as SvgGroupNode).children[0] as SvgGroupNode).children[0] = {
        ...((g.children[0] as SvgGroupNode).children[0] as SvgGroupNode).children[0] as SvgPathNode, fill: { kind: 'solid', color: '#ff0000' },
      };
    });
    expect(drafts.some((d) => JSON.stringify(d.data).includes('#ff0000'))).toBe(true);
  });

  it('keeps a stroke added to the box', () => {
    const drafts = draftsOf(PLAIN, (g) => { boxOf(g).stroke = { paint: { kind: 'solid', color: '#ff0000' }, width: 2 }; });
    expect(drafts.length).toBeGreaterThan(1);
    expect(drafts.some((d) => JSON.stringify(d.data).includes('#ff0000'))).toBe(true);
  });

  it('keeps metadata added to the box', () => {
    const drafts = draftsOf(PLAIN, (g) => { boxOf(g).meta = { wd: { attrs: { role: 'paper' } } }; });
    expect(drafts.length).toBeGreaterThan(1);
  });

  it('keeps a clip narrowed past the box', () => {
    const drafts = draftsOf({ ...PLAIN, overflow: 'clip' }, (g) => { g.clip = { kind: 'rect', x: 10, y: 20, width: 40, height: 40 }; });
    expect(drafts.length).toBeGreaterThan(1);
    expect(drafts[0]).toMatchObject({ kind: 'group', clip: 'outline', pose: { width: 40, height: 40 } });
  });

  it('keeps a box path reshaped or hidden', () => {
    const reshaped = draftsOf(PLAIN, (g) => { boxOf(g).path = { kind: 'rect', x: 10, y: 20, width: 80, height: 120 }; });
    expect(reshaped.length).toBeGreaterThan(1);
    const hidden = draftsOf(PLAIN, (g) => { boxOf(g).hidden = true; }, true);
    expect(hidden.length).toBeGreaterThan(1);
    expect(hidden.find((d) => (d.data as SvgKitLeafData).text === 'hello')!.data).not.toHaveProperty('background');
  });
});

describe('a text frame whose padding passes half its shorter side', () => {
  const WIDE = { x: 10, y: 20, width: 120, height: 40 };
  const DATA: SvgKitLeafData = { text: 'hi', background: { paint: solid('#ffffff') }, padding: 25 };

  it('insets each axis alone, as the canvas lays the text out', () => {
    const text = (svgLeafFromKit(DATA, WIDE) as SvgGroupNode).children.at(-1)!;
    expect(text).toMatchObject({ kind: 'text', x: 35, y: 40, width: 70, height: 0 });
  });

  it('reads the padding back whole', () => {
    const drafts = svgNodesToKitDrafts(parseSvg(serializeSvg([svgLeafFromKit(DATA, WIDE)!])), String);
    expect(drafts).toHaveLength(1);
    expect(drafts[0]).toMatchObject({ pose: WIDE, data: { padding: 25 } });
  });
});

describe('a padded text with no background and no clip', () => {
  it('round-trips its outer box and its padding', () => {
    const pose = { x: 10, y: 20, width: 160, height: 120, rotation: 0.3 };
    const node = svgLeafFromKit({ text: 'pad', padding: 12 }, pose)!;
    expect(node.kind).toBe('group');
    const drafts = svgNodesToKitDrafts(parseSvg(serializeSvg([node])), String);
    expect(drafts).toHaveLength(1);
    expect(drafts[0]!.pose).toMatchObject({ x: expect.closeTo(10, 4), y: expect.closeTo(20, 4), width: expect.closeTo(160, 4), height: expect.closeTo(120, 4), rotation: expect.closeTo(0.3, 6) });
    expect(drafts[0]!.data).toMatchObject({ text: 'pad', padding: expect.closeTo(12, 4) });
    expect(drafts[0]!.data).not.toHaveProperty('background');
  });
});
