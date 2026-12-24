import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { diagramThemeFrom, type DataEdge, type DataNode } from '@weasel-js/diagram';
import { laidOutPage } from '../../pageLayout';
import { onlyPage, sortedPage } from '../../testing/samePage';
import { parseArchitecture } from './parse';
import { readArchitecture } from './read';
import { writeArchitecture } from './write';

const CLOUD = readFileSync(join(__dirname, '..', '..', '__fixtures__', 'mermaid', 'architecture', 'cloud.mmd'), 'utf8');
const page = (text: string) => onlyPage(readArchitecture(text).document);
const node = (id: string) => page(CLOUD).data.nodes.find((n) => n.id === id)!;
const edge = (from: string, to: string) => page(CLOUD).data.edges.find((e) => e.from === from && e.to === to)!;

describe('reading a Mermaid architecture diagram', () => {
  it('reads a page of notation architecture, named as the file says', () => {
    expect(page(CLOUD)).toMatchObject({ name: 'Hosting', notation: 'architecture', direction: 'right' });
  });

  it('reads services in their built-in icon\'s outline, others as rounded boxes, and junctions as dots', () => {
    expect(node('gateway')).toEqual({ id: 'gateway', lines: ['Gateway'], outline: 'globe' });
    expect(node('server').outline).toBe('server');
    expect(node('db').outline).toBe('cylinder');
    expect(node('disk1').outline).toBe('disk');
    expect(node('fn').outline).toBe('roundRect');
    expect(node('web')).toEqual({ id: 'web', lines: ['Web App'], outline: 'roundRect' });
    expect(node('mid')).toMatchObject({ lines: [], outline: 'start', width: 12, height: 24 });
  });

  it('reads groups as containers, nested by `in`', () => {
    expect(page(CLOUD).data.containers).toEqual([
      { id: 'api', role: 'container', label: 'API', members: ['private', 'server', 'fn', 'mid'] },
      { id: 'private', role: 'container', label: 'Private', members: ['db', 'disk1'] },
    ]);
  });

  it('reads each side as a compass port, arrows as heads, and `{group}` as an end on the group', () => {
    expect(edge('gateway', 'server')).toMatchObject({ fromPort: 'e', toPort: 'w' });
    expect(edge('gateway', 'server').colors).toBeUndefined();
    expect(edge('server', 'mid')).toMatchObject({ fromPort: 's', toPort: 'n', colors: { markerEnd: null } });
    expect(edge('db', 'disk1')).toMatchObject({ fromPort: 'w', toPort: 'e', colors: { markerStart: 'arrow', markerEnd: null } });
    const group = edge('api', 'web');
    expect(group).toMatchObject({ toPort: 'w', colors: { markerStart: 'arrow' } });
    expect(group.fromPort).toBeUndefined();
  });

  it('warns of icons it has no outline for and of group icons', () => {
    expect(readArchitecture(CLOUD).warnings).toEqual([
      'Mermaid group icons were dropped: cloud.', 'Mermaid icons not built in were drawn as rounded boxes: logos:aws-lambda.',
      'Mermaid edge sides at a {group} end were dropped; an edge meets a group anywhere on its box.',
    ]);
  });

  it('lays the page out, the edge to a group meeting its box', () => {
    const laid = laidOutPage(page(CLOUD), { theme: diagramThemeFrom(undefined) });
    expect(laid.data.nodes.every((n) => n.at !== undefined)).toBe(true);
  });

  it('names the line it cannot read', () => {
    expect(() => parseArchitecture('architecture-beta\n  service a[A]\n  a -> b')).toThrow(/^Mermaid, line 3: cannot read "a -> b"/);
    expect(() => readArchitecture('architecture-beta\n  service a[A] in g')).toThrow('Mermaid, line 2: no group is named "g"');
    expect(() => readArchitecture('architecture-beta\n  service a[A]\n  a:R -- L:b')).toThrow('Mermaid, line 3: no service or junction is named "b"');
    expect(() => readArchitecture('architecture-beta\n  service a[A]\n  service a[B]')).toThrow('Mermaid, line 3: "a" already names a service, junction or group');
    expect(() => readArchitecture('architecture-beta\n  group a[A]\n  junction a')).toThrow('Mermaid, line 3: "a" already names');
    expect(() => readArchitecture('architecture-beta\n  group a[A] in a')).toThrow('Mermaid, line 2: group "a" would hold itself');
    expect(() => readArchitecture('architecture-beta\n  group a[A] in b\n  group b[B] in a')).toThrow('Mermaid, line 2: group "a" would hold itself');
    expect(() => readArchitecture('architecture-beta\n  group a[A] in b\n  group b[B] in c\n  group c[C] in b')).toThrow('Mermaid, line 3: group "b" would hold itself');
  });
});

describe('writing a Mermaid architecture diagram', () => {
  it('round-trips the fixture: text to page to text to page', () => {
    const first = page(CLOUD);
    const text = writeArchitecture({ pages: [first] }).text;
    expect(sortedPage(page(text))).toEqual(sortedPage(first));
    expect(writeArchitecture({ pages: [page(text)] }).text).toBe(text);
  });

  it('writes groups first, then services and junctions with their groups, then edges with their sides', () => {
    const text = writeArchitecture({ pages: [page(CLOUD)] }).text;
    expect(text).toContain('architecture-beta\n  group api[API]\n  group private[Private] in api\n  service gateway(internet)[Gateway]\n');
    expect(text).toContain('  service fn[Function] in api\n  service web[Web App]\n  junction mid in api\n');
    expect(text).toContain('  gateway:R --> L:server\n  server:B -- T:mid\n');
    expect(text).toContain('  db:L <-- R:disk1\n  server{group}:R <--> L:web\n');
  });

  it('keeps ids in other scripts, which it reads', () => {
    const { text } = writeArchitecture({ pages: [{
      kind: 'graph', id: 'p', width: 100, height: 100,
      data: { nodes: [{ id: 'café', lines: ['A'] }, { id: '日本' }], edges: [{ from: 'café', to: '日本' }] },
    }] });
    expect(page(text).data.nodes.map((n) => n.id)).toEqual(['café', '日本']);
  });

  it('writes a page from elsewhere with default sides, warning of what it drops', () => {
    const { text, warnings } = writeArchitecture({ pages: [{
      kind: 'graph', id: 'p', width: 100, height: 100,
      data: { nodes: [{ id: 'a', lines: ['A'], outline: 'hexagon' }, { id: 'b', colors: { fill: '#fff' } }], edges: [{ from: 'a', to: 'b', label: 'x' }] },
    }] });
    expect(text).toBe('architecture-beta\n  service a[A]\n  service b[]\n  a:R --> L:b\n');
    expect([...warnings].sort()).toEqual([
      'Mermaid architecture diagrams have no styles; colors were dropped.',
      'Mermaid architecture edges have no labels; they were dropped.',
      'Mermaid architecture services wear only its built-in icons; other outlines were dropped.',
    ]);
  });

  it('keeps a service\'s title when its id is written cleaned', () => {
    const text = writeArchitecture({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, data: { nodes: [{ id: 'my svc', lines: ['my svc'] }], edges: [] } }] }).text;
    expect(page(text).data.nodes[0]!.lines).toEqual(['my svc']);
  });

  it('drops an edge to a group holding no service of its own, with a warning, rather than meet an inner group', () => {
    const { text, warnings } = writeArchitecture({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, data: {
      nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'b', to: 'outer' }],
      containers: [{ id: 'outer', role: 'container', members: ['inner'] }, { id: 'inner', role: 'container', members: ['a'] }],
    } }] });
    expect(page(text).data.edges).toEqual([]);
    expect(warnings).toContain('Mermaid architecture edges meet a group through a service in it; edges to groups holding no service of their own were dropped.');
  });

  it('warns that an end it has no head for was written as an arrow', () => {
    const { warnings } = writeArchitecture({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, data: { nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'a', to: 'b', colors: { markerEnd: 'diamond' } }] } }] });
    expect(warnings).toContain('Mermaid architecture links end in arrows; other ends were written as arrows.');
  });

  it('warns that a group\'s colors were dropped', () => {
    const { warnings } = writeArchitecture({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, data: {
      nodes: [{ id: 'a' }], edges: [], containers: [{ id: 'g', role: 'container', members: ['a'], colors: { fill: '#fee' } }],
    } }] });
    expect(warnings).toContain('Mermaid architecture diagrams have no styles; colors were dropped.');
  });

  it('writes a service with no text as an empty title, which reads back with none', () => {
    const { text } = writeArchitecture({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, data: { nodes: [{ id: 'b', lines: [] }], edges: [] } }] });
    expect(page(text).data.nodes[0]!.lines).toEqual([]);
  });

  it('keeps a service\'s lines apart, without a warning', () => {
    const { text, warnings } = writeArchitecture({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, data: { nodes: [{ id: 'a', lines: ['web', 'tier'] }], edges: [] } }] });
    expect(page(text).data.nodes[0]!.lines).toEqual(['web', 'tier']);
    expect(warnings).toEqual([]);
  });

  it('warns that the spaces indenting a service\'s line were dropped', () => {
    const { warnings } = writeArchitecture({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, data: { nodes: [{ id: 'a', lines: ['web', '  tier'] }], edges: [] } }] });
    expect(warnings).toContain('Mermaid architecture titles hold no spaces at the ends of a line; they were dropped.');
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
      const back = page(writeArchitecture(renamed('architecture-beta\n  service x(server)[X]\n  service b(server)[B]\n  x:R -- L:b', 'x', acc)).text);
      expect(back.data.nodes).toHaveLength(2);
      expect(back.data.edges).toHaveLength(1);
    }
  });
});

describe('writing connector parts Mermaid architecture diagrams hold no place for', () => {
  it('warns that they were dropped', () => {
    const p = page('architecture-beta\n  service a(server)\n  service b(server)\n  a:R -- L:b');
    const edges = p.data.edges.map((e) => ({ ...e, endLabels: { from: '1' }, colors: { ...e.colors, stroke: '#f00', label: '#00f', width: 3 } }));
    const { warnings } = writeArchitecture({ pages: [{ ...p, data: { ...p.data, edges } }] });
    expect(warnings).toEqual(expect.arrayContaining(['Mermaid architecture diagrams have no labels at a connector\'s ends; they were dropped.', 'Mermaid architecture diagrams have no styles; colors were dropped.']));
  });

  it('warns that a dash was dropped', () => {
    const p = page('architecture-beta\n  service a(server)\n  service b(server)\n  a:R -- L:b');
    const edges = p.data.edges.map((e) => ({ ...e, colors: { ...e.colors, dash: [4, 4] } }));
    expect(writeArchitecture({ pages: [{ ...p, data: { ...p.data, edges } }] }).warnings).toContain('Mermaid architecture diagrams have no styles; colors were dropped.');
  });
});

describe('an edge whose routed sides are not a service\'s n, s, e or w', () => {
  it('warns that they were written as its right and left', () => {
    const { text, warnings } = writeArchitecture({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, data: {
      nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'a', to: 'b', routedPorts: { from: 'ne', to: 'sw' } }],
    } }] });
    expect(text).toContain('a:R --> L:b');
    expect(warnings).toContain('Mermaid architecture edges meet a service on its n, s, e or w side; other ports were written as its right or left.');
  });
});

describe('a page running other than right', () => {
  it('warns that its direction was dropped, and writes none for one running right', () => {
    const doc = (direction: 'down' | 'right') => ({ pages: [{ kind: 'graph' as const, id: 'p', width: 100, height: 100, direction, data: { nodes: [{ id: 'a' }], edges: [] } }] });
    expect(writeArchitecture(doc('down')).warnings).toContain('Mermaid architecture diagrams have no direction; they read back running right.');
    expect(writeArchitecture(doc('right')).warnings).toEqual([]);
  });
});

describe('ids the architecture reader takes', () => {
  it('are written as they are: a leading digit and a hyphen', () => {
    const doc = readArchitecture('architecture-beta\n  service node-1(server)\n  service 1(server)\n  node-1:R -- L:1').document;
    expect(page(writeArchitecture(doc).text).data.nodes.map((n) => n.id).sort()).toEqual(['1', 'node-1']);
  });
});

describe('a junction\'s size', () => {
  const warned = (node: Partial<DataNode>) => writeArchitecture({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, direction: 'right', data: {
    nodes: [{ id: 'j', outline: 'start', lines: [], ...node }], edges: [],
  } }] }).warnings;
  const SIZE = 'Mermaid sizes a shape to its text; shapes\' own sizes were dropped.';

  it('is warned of where it is not the one every junction reads back at', () => {
    expect(warned({ width: 24, height: 48, padding: 4 })).toEqual([SIZE]);
    expect(warned({ width: 24 })).toEqual([SIZE]);
    expect(warned({ height: 12 })).toEqual([SIZE]);
    expect(writeArchitecture(readArchitecture('architecture-beta\n  junction j').document).warnings).toEqual([]);
  });

  it('is a service\'s where the dot has text, whose padding is lost', () => {
    expect(warned({ lines: ['Go'], padding: 4 })).toContain('Mermaid spaces a shape\'s text its own way; padding, gaps, text placement and row heights were dropped.');
  });
});

describe('no-break spaces at the ends of a title', () => {
  it('read back as they were, on a service and a group, without a warning', () => {
    const first = page('architecture-beta\n  group g[&nbsp;Zone&nbsp;]\n  service a[&nbsp;API&nbsp;] in g');
    expect(first.data.nodes[0]!.lines).toEqual(['\u00a0API\u00a0']);
    const { text, warnings } = writeArchitecture({ pages: [first] });
    expect(page(text).data.nodes[0]!.lines).toEqual(['\u00a0API\u00a0']);
    expect(page(text).data.containers![0]!.label).toBe('\u00a0Zone\u00a0');
    expect(warnings).toEqual([]);
  });
});

describe('an edge\'s port on a group', () => {
  const GROUP = 'Mermaid architecture edges meet a group anywhere on its box; connectors\' ports on groups were dropped.';
  const warnings = (edge: Partial<DataEdge>) => writeArchitecture({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, direction: 'right', data: {
    nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'g', to: 'b', ...edge }], containers: [{ id: 'g', role: 'container', members: ['a'] }],
  } }] }).warnings;

  it('is warned of, whichever port and end it is, and not where a layout picked it', () => {
    expect(warnings({ fromPort: 'n' })).toEqual([GROUP]);
    expect(warnings({ fromPort: 'ne' })).toEqual([GROUP]);
    expect(warnings({ from: 'b', to: 'g', toPort: 's' })).toEqual([GROUP]);
    expect(warnings({ toPort: 'n' })).toEqual([]);
    expect(warnings({ routedPorts: { from: 'ne', to: 'w' } })).toEqual([]);
  });
});
