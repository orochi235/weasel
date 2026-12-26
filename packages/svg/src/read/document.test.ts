import { describe, it, expect } from 'vitest';
import { parseSvg } from './parse';
import { serializeSvg } from '../write/serialize';
import type { SvgNode, SvgTextNode } from '../types';

const SVG = 'http://www.w3.org/2000/svg';

function viewBoxOf(svg: string): number[] {
  return (/viewBox="([^"]+)"/.exec(svg)?.[1] ?? '').split(' ').map(Number);
}

describe('<text> whitespace', () => {
  it('collapses the indentation of a pretty-printed <text>', () => {
    const r = parseSvg(
      `<svg xmlns="${SVG}"><text x="0" y="0">\n`
      + `  <tspan font-weight="700">Hello</tspan>\n`
      + `  <tspan>world</tspan>\n`
      + `</text></svg>`,
    );
    const node = r.nodes[0] as SvgTextNode;
    expect(node.text).toBe('Hello world');
    expect(node.runs?.map((run) => run.text)).toEqual(['Hello', ' ', 'world']);
  });

  it('does not report a one-line label as four lines tall', () => {
    const r = parseSvg(`<svg xmlns="${SVG}"><text x="0" y="0" font-size="10">\n  Hi\n</text></svg>`);
    expect((r.nodes[0] as SvgTextNode).height).toBeCloseTo(12);
  });

  it('keeps line breaks under xml:space="preserve"', () => {
    const r = parseSvg(`<svg xmlns="${SVG}"><text x="0" y="0" xml:space="preserve">a\nb</text></svg>`);
    expect((r.nodes[0] as SvgTextNode).text).toBe('a\nb');
  });

  it('round-trips multi-line weasel text', () => {
    const nodes: SvgNode[] = [{
      kind: 'text', x: 0, y: 0, width: 100, height: 40, text: 'one\ntwo',
    }];
    const back = parseSvg(serializeSvg(nodes)).nodes[0] as SvgTextNode;
    expect(back.text).toBe('one\ntwo');
  });
});

describe('nested <svg>', () => {
  it('offsets children by the nested viewport origin', () => {
    const r = parseSvg(
      `<svg xmlns="${SVG}" viewBox="0 0 100 100">`
      + `<svg x="50" y="20"><rect width="10" height="10"/></svg></svg>`,
    );
    expect((r.nodes[0] as { path: unknown }).path).toEqual({
      kind: 'rect', x: 50, y: 20, width: 10, height: 10,
    });
  });

  it('keeps its opacity and its transform', () => {
    const r = parseSvg(
      `<svg xmlns="${SVG}" viewBox="0 0 100 100">`
      + `<svg x="5" opacity="0.5" transform="translate(10 0)"><rect width="10" height="10"/></svg></svg>`,
    );
    expect(r.warnings).toEqual([]);
    expect(r.nodes[0]).toMatchObject({
      kind: 'group', opacity: 0.5, children: [{ path: { kind: 'rect', x: 15, y: 0, width: 10, height: 10 } }],
    });
  });

  it('warns that a nested viewBox is not rescaled', () => {
    const r = parseSvg(
      `<svg xmlns="${SVG}"><svg viewBox="0 0 10 10" width="5" height="5">`
      + `<rect width="10" height="10"/></svg></svg>`,
    );
    expect(r.warnings.join('\n')).toMatch(/nested <svg> viewBox/);
  });
});

describe('root attributes', () => {
  it('converts an absolute unit on width, and warns on one it cannot convert', () => {
    const r = parseSvg(`<svg xmlns="${SVG}" width="100mm" height="50%" viewBox="0 0 10 10"/>`);
    expect(r.width).toBeCloseTo((100 * 96) / 25.4, 6);
    expect(r.warnings.join('\n')).not.toMatch(/width="100mm"/);
    expect(r.warnings.join('\n')).toMatch(/height="50%"/);
  });

  it('reads opacity from style=""', () => {
    const r = parseSvg(`<svg xmlns="${SVG}"><rect width="10" height="10" style="opacity:0.5"/></svg>`);
    expect((r.nodes[0] as { opacity?: number }).opacity).toBe(0.5);
  });
});

describe('computed viewBox', () => {
  it('covers a rotated leaf', () => {
    const nodes: SvgNode[] = [{
      kind: 'path',
      path: { kind: 'rect', x: 0, y: 0, width: 100, height: 10 },
      fill: { kind: 'solid', color: '#000000' },
      rotation: Math.PI / 2,
    }];
    expect(viewBoxOf(serializeSvg(nodes))).toEqual([45, -45, 10, 100]);
  });

  it('covers a transformed group', () => {
    const nodes: SvgNode[] = [{
      kind: 'group',
      transform: [1, 0, 0, 1, 200, 0],
      children: [{
        kind: 'path',
        path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 },
        fill: { kind: 'solid', color: '#000000' },
      }],
    }];
    expect(viewBoxOf(serializeSvg(nodes))).toEqual([200, 0, 10, 10]);
  });
});

describe('transform composition', () => {
  it('keeps a leaf rotation through a translated group', () => {
    const nodes: SvgNode[] = [{
      kind: 'group',
      transform: [1, 0, 0, 1, 500, -300],
      children: [{
        kind: 'path',
        path: { kind: 'rect', x: 10, y: 20, width: 40, height: 30 },
        fill: { kind: 'solid', color: '#000000' },
        rotation: 0.7,
      }],
    }];
    const r = parseSvg(serializeSvg(nodes));
    expect(r.warnings).toEqual([]);
    const group = r.nodes[0] as { kind: string; children: SvgNode[] };
    expect(group.kind).toBe('group');
    const leaf = group.children[0] as { rotation?: number; path: { x: number; y: number } };
    expect(leaf.rotation).toBeCloseTo(0.7, 5);
    expect(leaf.path.x).toBeCloseTo(510);
    expect(leaf.path.y).toBeCloseTo(-280);
  });

  it('keeps a text rotation through a translated group', () => {
    const nodes: SvgNode[] = [{
      kind: 'group',
      transform: [1, 0, 0, 1, 500, -300],
      children: [{
        kind: 'text', x: 0, y: 0, width: 100, height: 20, text: 'hi', rotation: 1.1,
      }],
    }];
    const r = parseSvg(serializeSvg(nodes));
    expect(r.warnings).toEqual([]);
    const group = r.nodes[0] as { children: SvgNode[] };
    expect((group.children[0] as SvgTextNode).rotation).toBeCloseTo(1.1, 5);
  });

  const leafUnder = (groupTransform: string) => {
    const r = parseSvg(
      `<svg xmlns="${SVG}"><g transform="${groupTransform}">`
      + '<rect x="0" y="0" width="100" height="100" transform="rotate(30 50 50)"/>'
      + '</g></svg>',
    );
    const group = r.nodes[0] as { children: SvgNode[] };
    return { warnings: r.warnings, leaf: group.children[0] as { rotation?: number } };
  };

  it('keeps a leaf rotation under a uniformly tiny parent scale', () => {
    const { warnings, leaf } = leafUnder('scale(0.0000001)');
    expect(warnings).toEqual([]);
    expect(leaf.rotation).toBeCloseTo(Math.PI / 6, 5);
  });

  it('drops a leaf transform under a singular parent, and says so', () => {
    const { warnings, leaf } = leafUnder('scale(0 1)');
    expect(leaf.rotation).toBeUndefined();
    expect(warnings).toEqual([expect.stringMatching(/singular/)]);
  });

  it('treats a large parent whose determinant is cancellation as singular', () => {
    const { warnings, leaf } = leafUnder('matrix(1000000 1000000 1000000 1000000.0000001 0 0)');
    expect(leaf.rotation).toBeUndefined();
    expect(warnings).toEqual([expect.stringMatching(/singular/)]);
  });
});

describe('stroke serialization', () => {
  it('writes stroke-opacity once when the paint carries one too', () => {
    const nodes: SvgNode[] = [{
      kind: 'path',
      path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 },
      fill: { kind: 'none' },
      stroke: { paint: { kind: 'solid', color: '#3366cc', opacity: 0.5 }, width: 2, opacity: 0.5 },
    }];
    const svg = serializeSvg(nodes);
    expect(svg.match(/stroke-opacity=/g)).toHaveLength(1);
    expect(parseSvg(svg).warnings).toEqual([]);
  });

  it('round-trips a parsed stroke-opacity without emitting invalid XML', () => {
    const once = parseSvg(
      `<svg xmlns="${SVG}"><path d="M0 0L10 0" fill="none" `
      + `stroke="#3366cc" stroke-width="2" stroke-opacity="0.4"/></svg>`,
    );
    const svg = serializeSvg(once.nodes);
    expect(parseSvg(svg).warnings).toEqual([]);
    expect(svg).toContain('stroke-opacity="0.4"');
  });
});

describe('unreadable text', () => {
  it('sets error, and the same text as its one warning, for malformed XML and a non-svg root', () => {
    for (const text of ['<svg xmlns="http://www.w3.org/2000/svg"><rect', '<html><body/></html>']) {
      const r = parseSvg(text);
      expect(r.nodes).toEqual([]);
      expect(r.error).toEqual(expect.any(String));
      expect(r.warnings).toEqual([r.error]);
    }
  });

  it('leaves error unset for an empty drawing', () => {
    expect(parseSvg('<svg xmlns="http://www.w3.org/2000/svg"/>').error).toBeUndefined();
  });
});
