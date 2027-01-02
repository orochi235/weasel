import { describe, expect, it } from 'vitest';
import { DIAGRAM_THEMES } from '@weasel-js/diagram';
import type { DiagramDocument, DocumentPage, ImportResult } from './document';
import { DIAGRAM_JSON } from './jsonFormat';
import { documentSpecs } from './toScene';

describe('DIAGRAM_JSON', () => {
  it('reads a page written before pages had kinds as a graph', () => {
    const text = JSON.stringify({
      format: 'weasel-diagram', version: 1,
      pages: [{ id: 'p', width: 100, height: 100, data: { nodes: [{ id: 'a', lines: ['A'] }], edges: [] } }],
    });
    expect(DIAGRAM_JSON.read!(text)).toMatchObject({ document: { pages: [{ id: 'p', kind: 'graph' }] } });
  });

  it('reads a version 1 graph page, written with groups, to the document the current version writes', () => {
    const page = (data: object, grid: object) => ({ kind: 'graph', id: 'p', width: 400, height: 300, layout: { name: 'grid', options: { grid } }, data });
    const nodes = [{ id: 'a', lines: ['A'] }, { id: 'b', lines: ['B'] }];
    const v1 = JSON.stringify({
      format: 'weasel-diagram', version: 1,
      pages: [page({ nodes, edges: [], groups: [{ id: 'G', members: ['a', 'b'], label: 'G' }] }, { columns: 1, groupColumns: { G: 2 } })],
    });
    const doc: DiagramDocument = {
      pages: [page({ nodes, edges: [], clusters: [{ id: 'G', members: ['a', 'b'], label: 'G' }] }, { columns: 1, clusterColumns: { G: 2 } }) as DocumentPage],
    };
    const written = DIAGRAM_JSON.write!(doc).text;
    expect(JSON.parse(written)).toMatchObject({ version: 3 });
    expect(DIAGRAM_JSON.read!(v1)).toEqual(DIAGRAM_JSON.read!(written));
    const specs = documentSpecs((DIAGRAM_JSON.read!(v1) as ImportResult).document);
    expect(specs.specs.some((s) => s.id === 'G')).toBe(true);
    expect(specs).toEqual(documentSpecs(doc));
  });

  it('refuses a version 1 graph page whose groups are not a list of items with string ids', () => {
    const text = (groups: unknown) => JSON.stringify({
      format: 'weasel-diagram', version: 1, pages: [{ id: 'p', width: 100, height: 100, data: { nodes: [], edges: [], groups } }],
    });
    for (const groups of [5, [{ members: [] }]]) {
      expect(() => DIAGRAM_JSON.read!(text(groups))).toThrow('A weasel diagram document with a page "p" whose groups is not a list of items with string ids');
    }
  });

  it('round-trips a plot page', () => {
    const doc: DiagramDocument = {
      pages: [{ kind: 'plot', id: 'c', width: 300, height: 200, data: { kind: 'xychart', series: [{ kind: 'line', values: [1, 2] }] } }],
    };
    expect(DIAGRAM_JSON.kinds).toContain('plot');
    expect(DIAGRAM_JSON.read!(DIAGRAM_JSON.write!(doc).text)).toEqual({ document: doc, warnings: [] });
  });

  it('lays out a page whose layout names an Object.prototype key as it does one of an unknown name', async () => {
    for (const name of ['toString', 'constructor', 'hasOwnProperty']) {
      const text = JSON.stringify({
        format: 'weasel-diagram', version: 1,
        pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, layout: { name }, data: { nodes: [{ id: 'a', lines: ['A'] }, { id: 'b', lines: ['B'] }], edges: [{ from: 'a', to: 'b' }] } }],
      });
      const { document } = await DIAGRAM_JSON.read!(text);
      expect(() => documentSpecs(document)).not.toThrow();
    }
  });

  it('refuses a document whose theme object is not a whole theme, and reads a whole one', () => {
    const page = { kind: 'graph', id: 'p', width: 100, height: 100, data: { nodes: [], edges: [] } };
    const text = (theme: unknown) => JSON.stringify({ format: 'weasel-diagram', version: 1, theme, pages: [page] });
    expect(() => DIAGRAM_JSON.read!(text({ roles: {} }))).toThrow(/theme does not check: .*roles: missing/);
    expect(() => DIAGRAM_JSON.read!(text(7))).toThrow(/theme does not check/);
    expect(DIAGRAM_JSON.read!(text(DIAGRAM_THEMES.paper))).toMatchObject({ document: { theme: DIAGRAM_THEMES.paper } });
    expect(DIAGRAM_JSON.read!(text('no-such-theme'))).toMatchObject({ document: { theme: 'no-such-theme' } });
  });

  it('refuses a page it could not draw: no id, size, data object, or a graph\'s lists', () => {
    const file = (page: object) => JSON.stringify({ format: 'weasel-diagram', version: 2, pages: [page] });
    const graph = { kind: 'graph', id: 'p', width: 10, height: 10, data: { nodes: [], edges: [] } };
    expect(() => DIAGRAM_JSON.read!(file(graph))).not.toThrow();
    const { data: _data, ...noData } = graph;
    const { width: _width, ...noWidth } = graph;
    for (const [page, says] of [
      [noData, /"p" with no data object/],
      [noWidth, /"p" whose width is not a finite size/],
      [{ ...graph, height: 'tall' }, /"p" whose height/],
      [{ ...graph, id: 3 }, /no string id/],
      [{ ...graph, data: { nodes: [] } }, /"p" whose graph data has no nodes and edges lists/],
      [{ ...graph, name: 7 }, /"p" whose name is not a string/],
      [{ kind: 'plot', id: 'c', width: 10, height: 10 }, /"c" with no data object/],
    ] as const) {
      expect(() => DIAGRAM_JSON.read!(file(page))).toThrow(says);
    }
  });

  it('refuses a sequence or plot page whose data it could not draw', () => {
    const file = (page: object) => JSON.stringify({ format: 'weasel-diagram', version: 2, pages: [page] });
    const seq = (data: object) => ({ kind: 'sequence', id: 's', width: 10, height: 10, data });
    const plot = (data: object) => ({ kind: 'plot', id: 'c', width: 10, height: 10, data });
    const message = { kind: 'message', id: 'm', from: 'a', to: 'a', line: 'solid', head: 'arrow' };
    const fragment = { kind: 'fragment', id: 'f', type: 'loop', sections: [{ id: '0', steps: [message] }] };
    for (const page of [
      seq({ participants: [{ id: 'a' }], steps: [message, fragment, { kind: 'activate', participant: 'a' }] }),
      seq({ participants: [], steps: [], boxes: [{ id: 'b', members: [] }] }),
      plot({ kind: 'pie', slices: [] }),
      plot({ kind: 'radar', axes: [], curves: [] }),
      plot({ kind: 'gantt', sections: [{ tasks: [{ name: 't', start: { kind: 'previous' }, end: { kind: 'duration', amount: 2, unit: 'd' } }] }] }),
      plot({ kind: 'gitgraph', commands: [{ kind: 'commit' }, { kind: 'branch', name: 'dev' }] }),
    ]) expect(() => DIAGRAM_JSON.read!(file(page))).not.toThrow();
    for (const [page, says] of [
      [seq({}), /"s" whose sequence data has no participants and steps lists/],
      [seq({ participants: [{}], steps: [] }), /"s" with a participant that has no string id/],
      [seq({ participants: [], steps: [{ kind: 'wave' }] }), /"s" with a step that is not a message, note, mark, or fragment/],
      [seq({ participants: [], steps: [{ ...fragment, sections: [{}] }] }), /"s" with a step that is not a message/],
      [seq({ participants: [], steps: [], boxes: [{ id: 'b' }] }), /"s" whose boxes is not a list of items with string ids and member lists/],
      [plot({}), /"c" whose plot data has no chart kind this reader knows/],
      [plot({ kind: 'bubble' }), /"c" whose plot data has no chart kind this reader knows/],
      [plot({ kind: 'pie' }), /"c" whose pie data has no slices list/],
      [plot({ kind: 'radar', axes: [], curves: {} }), /"c" whose radar data has no curves list/],
      [plot({ kind: 'pie', slices: [{ label: 'a' }] }), /"c" whose pie data has a slices entry missing a field it is drawn from/],
      [plot({ kind: 'gantt', sections: [{ tasks: [{ name: 't', start: { kind: 'after' }, end: { kind: 'until', ids: [] } }] }] }), /gantt data has a sections entry/],
      [plot({ kind: 'gitgraph', commands: [{ kind: 'merge' }] }), /gitgraph data has a commands entry/],
    ] as const) {
      expect(() => DIAGRAM_JSON.read!(file(page))).toThrow(says);
    }
  });

  it('refuses crossPageEdges that are not a list of edges', () => {
    const file = (crossPageEdges: unknown) => JSON.stringify({ format: 'weasel-diagram', version: 2, pages: [], crossPageEdges });
    expect(() => DIAGRAM_JSON.read!(file([{ from: 'a', to: 'b' }]))).not.toThrow();
    for (const bad of [{}, [null], [{ from: 'a' }], 'a->b']) {
      expect(() => DIAGRAM_JSON.read!(file(bad))).toThrow(/crossPageEdges is not a list of edges/);
    }
  });

  it('reads a version 2 cross-page edge\'s world points from the page its from end is on', () => {
    const page = (id: string, node: string) =>
      ({ kind: 'graph', id, width: 400, height: 300, data: { nodes: [{ id: node, lines: [node], at: { x: 50, y: 60 } }], edges: [] } });
    const v2 = JSON.stringify({
      format: 'weasel-diagram', version: 2, pages: [page('one', 'a'), page('two', 'c')],
      crossPageEdges: [{ id: 'ca', from: 'c', to: 'a', waypoints: [{ x: 500, y: 100 }], labelPlacement: { at: { near: { x: 480, y: 90 } } } }],
    });
    const [edge] = (DIAGRAM_JSON.read!(v2) as ImportResult).document.crossPageEdges!;
    // Page two starts at x 440 under layoutPages, past page one and the 40 gap.
    expect(edge).toMatchObject({ waypoints: [{ x: 60, y: 100 }], labelPlacement: { at: { near: { x: 40, y: 90 } } } });
  });
});

describe('DIAGRAM_JSON top-level keys', () => {
  it('reads only a document\'s own keys, so an unknown one does not survive a round trip', () => {
    const text = JSON.stringify({ format: 'weasel-diagram', version: 2, pages: [], theme: 'paper', foo: { bar: 1 } });
    const { document } = DIAGRAM_JSON.read!(text) as ImportResult;
    expect(document).toEqual({ pages: [], theme: 'paper' });
    expect(DIAGRAM_JSON.write!(document).text).not.toContain('foo');
  });
});

describe('DIAGRAM_JSON page items', () => {
  const file = (data: object) =>
    JSON.stringify({ format: 'weasel-diagram', version: 2, pages: [{ id: 'p', width: 10, height: 10, data }] });

  it('refuses a graph page whose nodes, edges, clusters, or containers are not items it can draw', () => {
    expect(() => DIAGRAM_JSON.read!(file({ nodes: [null], edges: [] }))).toThrow(/node that has no string id/);
    expect(() => DIAGRAM_JSON.read!(file({ nodes: [{ id: 'a' }], edges: [{ to: 1 }] }))).toThrow(/edge that has no string from and to/);
    expect(() => DIAGRAM_JSON.read!(file({ nodes: [], edges: [], clusters: [{}] }))).toThrow(/clusters is not a list/);
    expect(() => DIAGRAM_JSON.read!(file({ nodes: [], edges: [], containers: 'x' }))).toThrow(/containers is not a list/);
    expect(() => DIAGRAM_JSON.read!(file({ nodes: [{ id: 'a' }], edges: [{ from: 'a', to: 'a' }] }))).not.toThrow();
  });

  it('refuses a cluster, container, or lane whose members are not a list of ids', () => {
    const nodes = [{ id: 'a' }];
    expect(() => DIAGRAM_JSON.read!(file({ nodes, edges: [], clusters: [{ id: 'g' }] }))).toThrow(/"g" has no list of member ids/);
    expect(() => DIAGRAM_JSON.read!(file({ nodes, edges: [], containers: [{ id: 'k', members: 'ab' }] }))).toThrow(/"k" has no list of member ids/);
    expect(() => DIAGRAM_JSON.read!(file({ nodes, edges: [], containers: [{ id: 'k', lanes: 'ab' }] }))).toThrow(/"k" has lanes that are not a list/);
    expect(() => DIAGRAM_JSON.read!(file({ nodes, edges: [], containers: [{ id: 'k', lanes: [{ id: 'l', members: [1] }] }] })))
      .toThrow(/"l" has no list of member ids/);
    expect(() => DIAGRAM_JSON.read!(file({
      nodes, edges: [], clusters: [{ id: 'g', members: ['a'] }], containers: [{ id: 'k', lanes: [{ id: 'l' }] }],
    }))).not.toThrow();
  });
});

describe('DIAGRAM_JSON version', () => {
  it('refuses a document with no numeric version as such, not as a newer one', () => {
    for (const version of [undefined, '2']) {
      const text = JSON.stringify({ format: 'weasel-diagram', version, pages: [] });
      expect(() => DIAGRAM_JSON.read!(text)).toThrow(/no numeric version/);
    }
    expect(() => DIAGRAM_JSON.read!(JSON.stringify({ format: 'weasel-diagram', version: 4, pages: [] }))).toThrow(/newer/);
  });

  it('refuses a version below 1 or not a whole number, rather than reading it as version 1', () => {
    for (const version of [1.5, 0, -3]) {
      const text = JSON.stringify({ format: 'weasel-diagram', version, pages: [] });
      expect(() => DIAGRAM_JSON.read!(text)).toThrow(`version ${version}, which no writer has produced`);
    }
  });

  it('refuses a document that uses one id twice, across pages or for two pages', () => {
    const doc = (pages: object[]) => JSON.stringify({ format: 'weasel-diagram', version: 2, pages });
    const graph = (id: string, nodes: string[]) => ({ kind: 'graph', id, width: 10, height: 10, data: { nodes: nodes.map((n) => ({ id: n })), edges: [] } });
    expect(() => DIAGRAM_JSON.read!(doc([graph('p', ['a']), graph('q', ['a'])]))).toThrow('uses the id "a" twice');
    expect(() => DIAGRAM_JSON.read!(doc([graph('p', ['a']), graph('p', ['b'])]))).toThrow('uses the id "p" twice');
    expect(() => DIAGRAM_JSON.read!(doc([graph('p', ['a']), graph('q', ['b'])]))).not.toThrow();
    expect(() => DIAGRAM_JSON.read!(doc([graph('p', ['p'])]))).not.toThrow();
  });

  it('refuses a document whose edges repeat an id, or reuse a node id', () => {
    const doc = (edges: object[], crossPageEdges?: object[]) => JSON.stringify({
      format: 'weasel-diagram', version: 2, ...(crossPageEdges ? { crossPageEdges } : {}),
      pages: [{ kind: 'graph', id: 'p', width: 10, height: 10, data: { nodes: [{ id: 'a' }, { id: 'b' }], edges } }],
    });
    const edge = (id: string) => ({ id, from: 'a', to: 'b' });
    expect(() => DIAGRAM_JSON.read!(doc([edge('e1'), edge('e1')]))).toThrow('uses the id "e1" twice');
    expect(() => DIAGRAM_JSON.read!(doc([edge('a')]))).toThrow('uses the id "a" twice');
    expect(() => DIAGRAM_JSON.read!(doc([edge('e1')], [edge('e1')]))).toThrow('uses the id "e1" twice');
    expect(() => DIAGRAM_JSON.read!(doc([edge('e1'), edge('e2')]))).not.toThrow();
  });
});
