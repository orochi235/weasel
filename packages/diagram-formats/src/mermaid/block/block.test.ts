import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DIAGRAM_THEMES, diagramThemeFrom, type DiagramTheme } from '@weasel-js/diagram';
import { laidOutPage } from '../../pageLayout';
import { onlyPage, sortedPage } from '../../testing/samePage';
import { documentSpecs } from '../../toScene';
import { parseBlockDiagram } from './parse';
import { readBlockDiagram } from './read';
import { writeBlockDiagram } from './write';

const SYSTEM = readFileSync(join(__dirname, '..', '..', '__fixtures__', 'mermaid', 'block', 'system.mmd'), 'utf8');
const page = (text: string) => onlyPage(readBlockDiagram(text).document);
const node = (text: string, id: string) => page(text).data.nodes.find((n) => n.id === id)!;

describe('reading a Mermaid block diagram', () => {
  it('reads a page of notation block, laid out by grid with the file\'s columns, spans, and spaces', () => {
    expect(page(SYSTEM)).toMatchObject({ name: 'Request path', notation: 'block' });
    expect(page(SYSTEM).layout).toEqual({
      name: 'grid',
      options: {
        nodeGap: 24, rankGap: 40,
        grid: { columns: 3, clusterColumns: { services: 2 }, spans: { services: 3, wide: 3 }, skips: { gateway: 1, cache: 2 } },
      },
    });
  });

  it('reads blocks in the flowchart\'s shapes, bare ids as their own text', () => {
    expect(node(SYSTEM, 'client')).toMatchObject({ lines: ['Browser'], outline: 'roundRect' });
    expect(node(SYSTEM, 'gateway')).toMatchObject({ lines: ['Gateway'], outline: 'hexagon' });
    expect(node(SYSTEM, 'auth')).toMatchObject({ lines: ['Users'], outline: 'cylinder' });
    expect(node(SYSTEM, 'cache')).toMatchObject({ lines: ['Cache'], outline: 'ellipse' });
    expect(node(SYSTEM, 'worker')).toMatchObject({ lines: ['worker'], outline: 'rect' });
  });

  it('reads a nested block as a container holding its blocks in order, and links as edges', () => {
    const p = page(SYSTEM);
    expect(p.data.containers).toEqual([{ id: 'services', role: 'container', members: ['api', 'auth', 'queue', 'worker'] }]);
    expect(p.data.nodes.map((n) => n.id)).toEqual(['client', 'gateway', 'api', 'auth', 'queue', 'worker', 'cache', 'wide']);
    const edges = p.data.edges.map(({ from, to, label, colors }) => ({ from, to, label, colors }));
    expect(edges).toEqual([
      { from: 'client', to: 'gateway', label: undefined, colors: undefined },
      { from: 'gateway', to: 'api', label: 'routes', colors: undefined },
      { from: 'api', to: 'cache', label: undefined, colors: { dash: [4, 4] } },
      { from: 'worker', to: 'queue', label: undefined, colors: { markerEnd: null } },
    ]);
  });

  it('reads classes and styles as colors, and warns of what it drops', () => {
    expect(node(SYSTEM, 'gateway').colors).toEqual({ fill: '#ffeecc', stroke: '#aa6600' });
    expect(node(SYSTEM, 'cache').colors).toEqual({ fill: '#ddffdd' });
    expect(readBlockDiagram(SYSTEM).warnings).toEqual([
      'Mermaid shapes read as rectangles: asymmetric.', 'Mermaid statements a diagram does not hold were dropped: click.',
    ]);
  });

  it('names anonymous groups by their place, and reads arrows and spaces after the last block with a warning', () => {
    const { document, warnings } = readBlockDiagram('block-beta\n  block\n    a b\n  end\n  c<["go"]>(right) space');
    expect(onlyPage(document).data.containers![0]!.id).toBe('block-1');
    expect(warnings).toEqual([
      'Mermaid block arrows read as rectangles; their directions were dropped.',
      'Mermaid spaces after the last block in a row of blocks were dropped.',
    ]);
  });

  it('lays the page out in the file\'s grid', () => {
    const laid = laidOutPage(page(SYSTEM), { theme: diagramThemeFrom(undefined) });
    const at = (id: string) => laid.data.nodes.find((n) => n.id === id)!.at!;
    expect(Math.abs(at('client').y - at('gateway').y)).toBeLessThan(10);
    expect(at('gateway').x).toBeGreaterThan(at('client').x + 200);
    expect(Math.abs(at('auth').y - at('api').y)).toBeLessThan(20);
    expect(at('queue').y).toBeGreaterThan(at('api').y);
    expect(at('cache').y).toBeGreaterThan(at('worker').y);
    expect(at('wide').y).toBeGreaterThan(at('cache').y);
  });

  it('names the line it cannot read', () => {
    expect(() => parseBlockDiagram('block-beta\n  block:g\n    a')).toThrow('Mermaid, line 2: a block opened here is never closed');
    expect(() => parseBlockDiagram('block-beta\n  a["x"\n')).toThrow('Mermaid, line 2: a shape opened with "[" is never closed');
    expect(() => parseBlockDiagram('block-beta\n  a --> space')).toThrow(/^Mermaid, line 2: cannot read "a --> space"/);
    expect(() => parseBlockDiagram('block-beta\n  end')).toThrow('Mermaid, line 2: "end" closes no block');
  });

  it('gives `classDef default` to blocks but not to groups, as a flowchart gives it to nodes but not subgraphs', () => {
    const read = page('block-beta\n  block:g\n    a\n  end\n  classDef default fill:#ff0000');
    expect(read.data.nodes[0]!.colors).toEqual({ fill: '#ff0000' });
    expect(read.data.containers![0]!.colors).toBeUndefined();
  });

  it('refuses a group id given twice, or given to a block', () => {
    expect(() => readBlockDiagram('block-beta\n  block:g\n    a\n  end\n  block:g\n    b\n  end')).toThrow('Mermaid, line 5: "g" already names a group');
    expect(() => readBlockDiagram('block-beta\n  g\n  block:g\n    a\n  end')).toThrow('Mermaid, line 2: "g" already names a group');
    expect(() => readBlockDiagram('block-beta\n  block:g\n    a\n  end\n  g')).toThrow('Mermaid, line 5: "g" already names a group');
  });

  it('gives an anonymous group an id no block holds', () => {
    const read = readBlockDiagram('block-beta\n  block-1\n  block\n    a\n  end');
    expect(onlyPage(read.document).data.containers!.map((c) => c.id)).toEqual(['block-2']);
    expect(() => documentSpecs(read.document)).not.toThrow();
  });

  it('keeps a block named __proto__ as its own grid entry', () => {
    const grid = page('block-beta\n  columns 3\n  space __proto__:2').layout?.options?.grid;
    expect(Object.getPrototypeOf(grid!.spans)).toBe(Object.prototype);
    expect(Object.hasOwn(grid!.spans!, '__proto__') && grid!.spans!['__proto__']).toBe(2);
    expect(Object.hasOwn(grid!.skips!, '__proto__') && grid!.skips!['__proto__']).toBe(1);
  });

  it('places a space before a line of links ahead of that line\'s first new block', () => {
    const { document, warnings } = readBlockDiagram('block-beta\n  columns 3\n  space\n  a --> b\n  c');
    expect(onlyPage(document).layout?.options?.grid?.skips).toEqual({ a: 1 });
    expect(warnings).toEqual([]);
  });

  it('warns that a lean-left block reads as its mirror image', () => {
    expect(readBlockDiagram('block-beta\n  a[\\"x"\\]').warnings).toContain('Mermaid shapes read as their mirror images: lean-left.');
  });

  it('joins a link to a group declared after it', () => {
    const read = readBlockDiagram('block-beta\n  x --> G\n  block:G\n    a\n  end');
    expect(onlyPage(read.document).data.nodes.map((n) => n.id)).toEqual(['x', 'a']);
    expect(onlyPage(read.document).data.edges).toMatchObject([{ from: 'x', to: 'G' }]);
    expect(() => documentSpecs(read.document)).not.toThrow();
  });
});

describe('reading a block declared again', () => {
  it('takes the span it gives, 1 among them, and keeps the one it had where it gives none', () => {
    const spans = (again: string) => page(`block-beta\n  columns 3\n  a:2\n  ${again}`).layout?.options?.grid?.spans;
    expect(spans('a["Updated"]:1')).toBeUndefined();
    expect(spans('a["Updated"]:3')).toEqual({ a: 3 });
    expect(spans('a["Updated"]')).toEqual({ a: 2 });
    expect(spans('a:0')).toEqual({ a: 2 });
  });

  it('as an arrow, makes it the rectangle a new arrow is', () => {
    expect(node('block-beta\n  a("Service")\n  a<["Next"]>(right)', 'a')).toEqual({ id: 'a', lines: ['Next'], outline: 'rect' });
  });
});

describe('writing a Mermaid block diagram', () => {
  it('round-trips the fixture: text to page to text to page', () => {
    const first = page(SYSTEM);
    const text = writeBlockDiagram({ pages: [first] }).text;
    expect(sortedPage(page(text))).toEqual(sortedPage(first));
    expect(writeBlockDiagram({ pages: [page(text)] }).text).toBe(text);
  });

  it('writes grid counts as whole numbers its reader reads', () => {
    const base = page('block-beta\n  block:g\n    a\n  end\n  b');
    const grid = { columns: 2.5, clusterColumns: { g: 1.6 }, spans: { b: 2.5 }, skips: { b: 1.4, g: 0.2 } };
    const { text, warnings } = writeBlockDiagram({ pages: [{ ...base, layout: { name: 'grid', options: { grid } } }] });
    expect(text).toContain('block-beta\n  columns 3\n  block:g\n    columns 2\n    a\n  end\n  space\n  b:3\n');
    expect(page(text).layout).toMatchObject({ options: { grid: { columns: 3, clusterColumns: { g: 2 }, spans: { b: 3 }, skips: { b: 1 } } } });
    expect(warnings).toContain('Mermaid block column counts are whole numbers; others were rounded.');
    expect(warnings).toContain('Mermaid block spaces are whole numbers; others were rounded.');
  });

  it('writes columns, spans, spaces, groups, and links', () => {
    const text = writeBlockDiagram({ pages: [page(SYSTEM)] }).text;
    expect(text).toContain('block-beta\n  columns 3\n  client("Browser")\n  space\n  gateway{{"Gateway"}}\n  block:services:3\n    columns 2\n');
    expect(text).toContain('  space:2\n  cache(("Cache"))\n  wide["Logs"]:3\n');
    expect(text).toContain('  gateway -- "routes" --> api\n  api -.-> cache\n  worker --- queue\n');
    expect(text).toContain('  style gateway fill:#ffeecc,stroke:#aa6600\n');
  });

  it('names a group whose id looks minted when an edge or a style names it, so both read back onto it', () => {
    const text = 'block-beta\n  block:block-1\n    a\n  end\n  x\n  x --> block-1\n  style block-1 fill:#f00';
    const back = page(writeBlockDiagram(readBlockDiagram(text).document).text);
    expect(back.data.nodes.map((n) => n.id).sort()).toEqual(['a', 'x']);
    const group = back.data.containers![0]!;
    expect(group.colors).toEqual({ fill: '#ff0000' });
    expect(back.data.edges.map((e) => [e.from, e.to])).toEqual([['x', group.id]]);
    expect(writeBlockDiagram(readBlockDiagram('block-beta\n  block\n    a\n  end').document).text).toContain('  block\n');
  });

  it('writes a page laid out some other way as one row', () => {
    const { text } = writeBlockDiagram({ pages: [{
      kind: 'graph', id: 'p', width: 100, height: 100,
      data: { nodes: [{ id: 'a', lines: ['A'], outline: 'stadium' }, { id: 'b' }], edges: [{ from: 'a', to: 'b', label: 'x' }] },
    }] });
    expect(text).toBe('block-beta\n  a(["A"])\n  b[" "]\n  a -- "x" --> b\n');
  });

  it('renames a block whose id the reader takes for a keyword, so it reads back', () => {
    for (const id of ['block', 'space', 'columns']) {
      const text = writeBlockDiagram({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, data: { nodes: [{ id, lines: ['x'] }, { id: 'auto', lines: ['y'] }], edges: [] } }] }).text;
      expect(onlyPage(readBlockDiagram(text).document).data.nodes.map((n) => n.lines)).toEqual([['x'], ['y']]);
    }
  });

  it('reads a block or group named for an Object.prototype member as having no span, space, columns, or brackets', () => {
    const { text } = writeBlockDiagram({ pages: [{
      kind: 'graph', id: 'p', width: 100, height: 100, layout: { name: 'grid', options: { grid: { columns: 2 } } },
      data: { nodes: [{ id: 'constructor', lines: ['A'], outline: 'toString' }], edges: [], containers: [{ id: 'toString', role: 'container', members: ['constructor'] }] },
    }] });
    expect(text).toBe('block-beta\n  columns 2\n  block:toString\n    constructor["A"]\n  end\n');
  });

  it('warns that an end it has no head for was written as an arrow', () => {
    const { warnings } = writeBlockDiagram({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, data: { nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'a', to: 'b', colors: { markerEnd: 'diamond' } }] } }] });
    expect(warnings).toContain('Mermaid block diagram links end in arrows; other ends were written as arrows.');
  });

  it('warns that a link\'s colors were dropped', () => {
    const { warnings } = writeBlockDiagram({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, data: {
      nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'a', to: 'b', colors: { stroke: '#f00' } }],
    } }] });
    expect(warnings).toContain('Mermaid block diagram links have no styles; their colors were dropped.');
  });

  it('warns that a link width other than thick was dropped, and keeps a thick one quietly', () => {
    const warned = (colors: { width: number; dash?: number[] }) => writeBlockDiagram({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, data: {
      nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'a', to: 'b', colors }],
    } }] }).warnings.includes('Mermaid block diagram links are thin, thick (width 3), or dotted; other widths were dropped.');
    expect([warned({ width: 2 }), warned({ width: 6 }), warned({ width: 3, dash: [4, 4] }), warned({ width: 3 })]).toEqual([true, true, true, false]);
  });
});

describe('writing a link as wide as its theme draws it', () => {
  it('warns where the width is 3 or more and is not what the link reads back as', () => {
    const paper = DIAGRAM_THEMES.paper!;
    const warned = (width: number, dash?: number[]) => {
      const theme: DiagramTheme = { ...paper, edge: { ...paper.edge, width } };
      return writeBlockDiagram({ theme, pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, data: {
        nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'a', to: 'b', ...(dash ? { colors: { dash } } : {}) }],
      } }] }).warnings.some((w) => w.startsWith('Mermaid block diagram links are thin'));
    };
    expect([warned(6), warned(3, [4, 4]), warned(3), warned(1.5), warned(1.5, [4, 4])]).toEqual([true, true, false, false, false]);
  });
});

/** `text` read, with node `from` renamed `to` in its nodes and edges. */
const renamed = (text: string, from: string, to: string) => {
  const p = page(text);
  const id = (s: string) => (s === from ? to : s);
  const data = { ...p.data, nodes: p.data.nodes.map((n) => ({ ...n, id: id(n.id) })), edges: p.data.edges.map((e) => ({ ...e, from: id(e.from), to: id(e.to) })) };
  return { pages: [{ ...p, data }] };
};

describe('an id Mermaid reads as accessibility text', () => {
  it('is renamed when written, so its line reads back as a statement of the diagram', () => {
    for (const acc of ['accTitle', 'accDescr']) {
      const back = page(writeBlockDiagram(renamed('block-beta\n  x{"d"}\n  b\n  x --> b', 'x', acc)).text);
      expect(back.data.nodes).toHaveLength(2);
      expect(back.data.edges).toHaveLength(1);
    }
  });
});

describe('a space before a block mentioned again', () => {
  it('goes before the next new block, as Mermaid places it, on an items line as on a links line', () => {
    for (const line of ['a b', 'a --> b']) {
      const p = page(`block-beta\n  a\n  space\n  ${line}`);
      expect(p.layout).toMatchObject({ options: { grid: { skips: { b: 1 } } } });
    }
  });
});

describe('writing a dash its dashed line does not draw', () => {
  it('warns that it was written as the one it draws', () => {
    const doc = (dash: number[]) => ({ pages: [{ kind: 'graph' as const, id: 'p', width: 100, height: 100, data: {
      nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'a', to: 'b', colors: { dash } }],
    } }] });
    const message = 'Mermaid block diagram lines draw one dash; other dashes were written as it.';
    expect(writeBlockDiagram(doc([10, 2])).warnings).toContain(message);
    expect(writeBlockDiagram(doc([4, 4])).warnings).not.toContain(message);
  });
});

describe('writing a grid skip of 0', () => {
  it('writes no space and warns of no space dropped', () => {
    const { text, warnings } = writeBlockDiagram({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100,
      notation: 'block', layout: { name: 'grid', options: { nodeGap: 24, rankGap: 40, grid: { skips: { b: 0 } } } }, data: { nodes: [{ id: 'a', lines: ['a'] }, { id: 'b', lines: ['b'] }], edges: [] } }] });
    expect(text).toBe('block-beta\n  a\n  b\n');
    expect(warnings.filter((m) => m.startsWith('Mermaid block spaces'))).toEqual([]);
  });
});

describe('writing a page laid out as a block diagram\'s grid', () => {
  it('warns of no layout dropped, and does for gaps it cannot write', () => {
    const message = 'Mermaid holds no layout settings; the page\'s layout and its options were dropped.';
    expect(writeBlockDiagram(readBlockDiagram(SYSTEM).document).warnings).not.toContain(message);
    const p = page('block-beta\n  a b');
    expect(writeBlockDiagram({ pages: [{ ...p, layout: { name: 'grid', options: { nodeGap: 5 } } }] }).warnings).toContain(message);
    expect(writeBlockDiagram({ pages: [{ ...p, layout: { name: 'force' } }] }).warnings).toContain(message);
  });
});

describe('reading `columns auto` after a count', () => {
  it('leaves the count unset, in a group as at the top', () => {
    const grid = (text: string) => page(text).layout?.options?.grid;
    expect(grid('block-beta\n  columns 2\n  columns auto\n  a b c')).toEqual({});
    expect(grid('block-beta\n  block:g\n    columns 2\n    columns auto\n    a b c\n  end')).toEqual({});
  });
});

describe('reading a column count or span of 0', () => {
  it('drops it, with a warning', () => {
    const message = 'Mermaid block column counts and spans are whole numbers from 1; those of 0 were dropped.';
    for (const text of ['block-beta\n  columns 0\n  a b', 'block-beta\n  block:g:0\n    columns 0\n    a\n  end', 'block-beta\n  a:0 b']) {
      const { document, warnings } = readBlockDiagram(text);
      expect(onlyPage(document).layout).toEqual({ name: 'grid', options: { nodeGap: 24, rankGap: 40, grid: {} } });
      expect(warnings).toContain(message);
    }
  });
});

describe('reading a group holding no blocks before a block beside it', () => {
  it('warns that it moved after them, as the grid places it, and not when it is last', () => {
    const message = 'Mermaid block groups holding no blocks stand after the blocks beside them; they were moved there.';
    expect(readBlockDiagram('block-beta\n  columns 3\n  a\n  block:g\n  end\n  b').warnings).toContain(message);
    expect(readBlockDiagram('block-beta\n  block:o\n    block:g\n    end\n    a\n  end').warnings).toContain(message);
    expect(readBlockDiagram('block-beta\n  a\n  b\n  block:g\n  end').warnings).not.toContain(message);
    expect(readBlockDiagram('block-beta\n  block:o\n    block:g\n      x\n    end\n  end\n  a').warnings).not.toContain(message);
  });
});

describe('writing a group whose id reads as one the reader mints', () => {
  it('writes the id where the reader would mint another, so every group reads back as itself', () => {
    const doc = (ids: string[]) => ({ pages: [{ kind: 'graph' as const, id: 'p', width: 100, height: 100, notation: 'block', data: {
      nodes: ids.map((g) => ({ id: `${g}x`, lines: ['x'] })), edges: [],
      containers: ids.map((g) => ({ id: g, role: 'container' as const, members: [`${g}x`] })),
    } }] });
    for (const ids of [['block-2'], ['block-2', 'block-1'], ['block-1', 'block-3'], ['block-1', 'block-2']]) {
      const back = page(writeBlockDiagram(doc(ids)).text);
      expect((back.data.containers ?? []).map((c) => c.id).sort()).toEqual([...ids].sort());
    }
    expect(writeBlockDiagram(doc(['block-1', 'block-2'])).text).not.toContain('block:');
  });
});

describe('writing a block id holding a hyphen', () => {
  it('keeps it, whatever word it starts with', () => {
    const doc = { pages: [{ kind: 'graph' as const, id: 'p', width: 100, height: 100, notation: 'block', data: {
      nodes: ['web-1', 'click-a', 'direction-b'].map((id) => ({ id, lines: ['x'] })), edges: [],
    } }] };
    expect(page(writeBlockDiagram(doc).text).data.nodes.map((n) => n.id)).toEqual(['web-1', 'click-a', 'direction-b']);
  });
});

describe('reading a line whose blocks and links do not take turns', () => {
  it('names the line, for two links in a row, two blocks in a row, or a link at the end', () => {
    for (const line of ['a --> --> b c', 'a b --> --> c', 'a b -->', 'a --> b c', 'a b --> c']) {
      expect(() => parseBlockDiagram(`block-beta\n  ${line}`)).toThrow(`Mermaid, line 2: cannot read "${line}" as blocks joined by links`);
    }
    expect(parseBlockDiagram('block-beta\n  a --> b --> c').stmts[0]).toMatchObject({ kind: 'links', ends: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] });
  });
});

describe('ids the block reader takes', () => {
  it('may start with a keyword: read and written back as a block, a link end, and a group', () => {
    for (const id of ['space.api', 'space-1', 'click-a', 'click.b', 'direction-b', 'directionÉtage', 'clické', 'style.x', 'api.v1']) {
      const p = page(`block-beta\n  ${id}["One"]\n  a --> ${id}\n  ${id} --> a`);
      expect(p.data.nodes.map((n) => [n.id, n.lines])).toEqual([[id, ['One']], ['a', ['a']]]);
      expect(p.data.edges.map((e) => [e.from, e.to])).toEqual([['a', id], [id, 'a']]);
      expect(sortedPage(page(writeBlockDiagram({ pages: [p] }).text))).toEqual(sortedPage(p));

      const g = page(`block-beta\n  block:${id}\n    b\n  end\n  a --> ${id}`);
      expect(g.data.containers!.map((c) => c.id)).toEqual([id]);
      expect(g.data.edges.map((e) => [e.from, e.to])).toEqual([['a', id]]);
      expect(sortedPage(page(writeBlockDiagram({ pages: [g] }).text))).toEqual(sortedPage(g));
    }
  });

  it('may be a command\'s word, where a bracket or a link follows it rather than an argument', () => {
    for (const word of ['click', 'direction', 'style', 'class', 'classDef']) {
      const { document, warnings } = readBlockDiagram(`block-beta\n  ${word}["One"]\n  ${word} --> a\n  ${word} -- "x" --> a`);
      expect(onlyPage(document).data.nodes.map((n) => n.id)).toEqual([word, 'a']);
      expect(onlyPage(document).data.edges).toHaveLength(2);
      expect(warnings).toEqual([]);
    }
    const { document, warnings } = readBlockDiagram('block-beta\n  a\n  direction LR\n  click a "url"\n  style a fill:#ff0000');
    expect(onlyPage(document).data.nodes).toEqual([{ id: 'a', lines: ['a'], outline: 'rect', colors: { fill: '#ff0000' } }]);
    expect(warnings).toEqual(['Mermaid statements a diagram does not hold were dropped: direction, click.']);
  });

  it('are the same for a group, so one a link could not name is refused', () => {
    expect(() => parseBlockDiagram('block-beta\n  a\n  block:api--west\n    b\n  end')).toThrow(/^Mermaid, line 3: cannot read/);
  });

  it('are written as they are: a leading digit, a hyphen, and a dot', () => {
    const doc = readBlockDiagram('block-beta\n  1 node-1 a.b\n  1 --> a.b').document;
    const back = onlyPage(readBlockDiagram(writeBlockDiagram(doc).text).document);
    expect(back.data.nodes.map((n) => n.id).sort()).toEqual(['1', 'a.b', 'node-1']);
  });

  it('keep a minted group id that a link names', () => {
    const doc = readBlockDiagram('block-beta\n  a\n  block\n    c\n  end').document;
    const p = onlyPage(doc);
    const linked = { ...doc, pages: [{ ...p, data: { ...p.data, edges: [{ from: 'a', to: p.data.containers![0]!.id }] } }] };
    const back = onlyPage(readBlockDiagram(writeBlockDiagram(linked).text).document);
    expect(back.data.containers?.map((c) => c.id)).toEqual(['block-1']);
  });
});

describe('a link label of several lines', () => {
  it('reads back with its breaks, without a warning', () => {
    const { text, warnings } = writeBlockDiagram({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, data: {
      nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'a', to: 'b', label: 'Requests\nper second' }],
    } }] });
    expect(page(text).data.edges[0]!.label).toBe('Requests\nper second');
    expect(warnings).toEqual([]);
    expect(page('block-beta\n  a -- "one<br>two" --> b').data.edges[0]!.label).toBe('one\ntwo');
  });
});
