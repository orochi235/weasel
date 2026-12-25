import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { DataNode } from '@weasel-js/diagram';
import { onlyPage, sortedPage } from '../../testing/samePage';
import { parseErDiagram } from './parse';
import { readErDiagram } from './read';
import { writeErDiagram } from './write';

const ORDERS = readFileSync(join(__dirname, '..', '..', '__fixtures__', 'mermaid', 'er', 'orders.mmd'), 'utf8');
const page = (text: string) => onlyPage(readErDiagram(text).document);
const node = (text: string, id: string) => page(text).data.nodes.find((n) => n.id === id) as DataNode;
const edge = (text: string, from: string, to: string) => page(text).data.edges.find((e) => e.from === from && e.to === to)!;

describe('reading a Mermaid ER diagram', () => {
  it('reads a page of notation er', () => {
    expect(page(ORDERS)).toMatchObject({ name: 'Orders schema', notation: 'er' });
  });

  it('reads an entity as its name, a divider, and a field per attribute: type, then name, keys, and comment', () => {
    expect(node(ORDERS, 'CUSTOMER').rows).toEqual([
      { kind: 'label', text: 'CUSTOMER' }, { kind: 'divider' },
      { kind: 'field', label: 'string', value: 'name' },
      { kind: 'field', label: 'string', value: 'email UK "login address"' },
      { kind: 'field', label: 'int', value: 'id PK' },
    ]);
    expect(node(ORDERS, 'LINE_ITEM').rows![3]).toEqual({ kind: 'field', label: 'int', value: 'productId PK, FK "the product sold"' });
    expect(node(ORDERS, 'PRODUCT').rows![0]).toEqual({ kind: 'label', text: 'Catalog product' });
    expect(node(ORDERS, 'ADDRESS').rows).toEqual([{ kind: 'label', text: 'ADDRESS' }]);
  });

  it('reads each cardinality as a crow\'s foot, and a non-identifying relationship as dashed', () => {
    expect(edge(ORDERS, 'CUSTOMER', 'ORDER')).toMatchObject({ label: 'places', colors: { markerStart: 'crow-one', markerEnd: 'crow-zero-many' } });
    expect(edge(ORDERS, 'ORDER', 'LINE_ITEM').colors).toEqual({ markerStart: 'crow-one', markerEnd: 'crow-one-many' });
    expect(edge(ORDERS, 'PRODUCT', 'LINE_ITEM')).toMatchObject({
      label: 'appears in', colors: { markerStart: 'crow-zero-one', markerEnd: 'crow-zero-many', dash: [4, 4] },
    });
    expect(edge(ORDERS, 'CUSTOMER', 'ADDRESS').colors).toEqual({ markerStart: 'crow-one-many', markerEnd: 'crow-one', dash: [4, 4] });
  });

  it('reads styles as colors, warning of nothing it keeps', () => {
    expect(node(ORDERS, 'ORDER').colors).toEqual({ fill: '#eeeeff', stroke: '#333366' });
    expect(readErDiagram(ORDERS).warnings).toEqual([]);
  });

  it('names the line it cannot read', () => {
    expect(() => parseErDiagram('erDiagram\nA {\nstring\n}')).toThrow(/^Mermaid, line 3: cannot read "string" as an attribute/);
    expect(() => parseErDiagram('erDiagram\nA ||--|| B')).toThrow(/^Mermaid, line 2: cannot read/);
    expect(() => parseErDiagram('erDiagram\nA {\nint id')).toThrow('Mermaid, line 2: entity A is never closed');
  });
});

describe('writing a Mermaid ER diagram', () => {
  it('round-trips the fixture: text to page to text to page', () => {
    const first = page(ORDERS);
    const text = writeErDiagram({ pages: [first] }).text;
    expect(sortedPage(page(text))).toEqual(sortedPage(first));
    expect(writeErDiagram({ pages: [page(text)] }).text).toBe(text);
  });

  it('writes entities with their attributes and relationships with their cardinalities', () => {
    const text = writeErDiagram({ pages: [page(ORDERS)] }).text;
    expect(text).toContain('  PRODUCT["Catalog product"] {\n    string sku PK\n');
    expect(text).toContain('  PRODUCT |o..o{ LINE_ITEM : "appears in"');
    expect(text).toContain('  ADDRESS\n');
  });

  it('writes an end with no crow\'s foot as exactly one, with a warning', () => {
    const { text, warnings } = writeErDiagram({ pages: [{
      kind: 'graph', id: 'p', width: 100, height: 100, data: { nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'a', to: 'b' }] },
    }] });
    expect(text).toContain('a ||--|| b : ""');
    expect(warnings).toContain('Mermaid ER relationships end in crow\'s feet; other ends were written as exactly one.');
  });

  it('writes an end named for an Object.prototype member as exactly one', () => {
    const { text } = writeErDiagram({ pages: [{
      kind: 'graph', id: 'p', width: 100, height: 100, data: { nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'a', to: 'b', colors: { markerEnd: 'constructor' } }] },
    }] });
    expect(text).toContain('a ||--|| b : ""');
  });

  it('writes an id holding a hyphen as itself, as it reads one', () => {
    const { text } = writeErDiagram(readErDiagram('erDiagram\n  LINE-ITEM ||--o{ ORDER : has').document);
    expect(text).toContain('  LINE-ITEM ||--o{ ORDER : "has"');
  });

  it('drops a connector to a container, with a warning', () => {
    const { text, warnings } = writeErDiagram({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, data: {
      nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'a', to: 'g' }], containers: [{ id: 'g', role: 'container', members: ['b'] }],
    } }] });
    expect(text).not.toContain('--');
    expect(warnings).toContain('Mermaid ER relationships join entities; connectors to containers were dropped.');
  });

  it('keeps an entity\'s name when its id is written cleaned', () => {
    const text = writeErDiagram({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, data: { nodes: [{ id: 'my entity', lines: ['my entity'] }], edges: [] } }] }).text;
    expect(page(text).data.nodes[0]!.rows?.[0]).toEqual({ kind: 'label', text: 'my entity' });
  });

  it('keeps an entity\'s blank name, written as an empty alias, rather than reading its id', () => {
    const text = writeErDiagram({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, data: { nodes: [{ id: 'A', rows: [{ kind: 'label', text: '' }] }], edges: [] } }] }).text;
    expect(text).toContain('A[""]');
    expect(page(text).data.nodes[0]!.rows?.[0]).toEqual({ kind: 'label', text: '' });
    expect(page('erDiagram\n  A[ ]').data.nodes[0]!.rows?.[0]).toEqual({ kind: 'label', text: 'A' });
  });
});

/** `text` read, with node `from` renamed `to` in its nodes, their names, and edges. */
const renamed = (text: string, from: string, to: string) => {
  const p = page(text);
  const id = (s: string) => (s === from ? to : s);
  const data = { ...p.data, nodes: p.data.nodes.map((n) => ({ ...n, id: id(n.id), rows: n.rows?.map((r) => (r.kind === 'label' ? { ...r, text: id(r.text) } : r)) })), edges: p.data.edges.map((e) => ({ ...e, from: id(e.from), to: id(e.to) })) };
  return { pages: [{ ...p, data }] };
};

describe('an id Mermaid reads as accessibility text', () => {
  it('is renamed when written, so its line reads back as a statement of the diagram', () => {
    for (const acc of ['accTitle', 'accDescr']) {
      const back = page(writeErDiagram(renamed('erDiagram\n  x {\n    string name\n  }\n  x ||--o{ b : has', 'x', acc)).text);
      expect(back.data.nodes).toHaveLength(2);
      expect(back.data.edges).toHaveLength(1);
      expect(back.data.nodes.find((n) => n.id !== 'b')!.rows!.slice(1)).toEqual(node('erDiagram\n  x {\n    string name\n  }', 'x').rows!.slice(1));
    }
  });
});

describe('writing connector parts Mermaid ER diagrams hold no place for', () => {
  it('warns that they were dropped', () => {
    const p = page('erDiagram\n  a ||--o{ b : has');
    const edges = p.data.edges.map((e) => ({ ...e, endLabels: { from: '1' }, colors: { ...e.colors, stroke: '#f00', label: '#00f', width: 3 } }));
    const { warnings } = writeErDiagram({ pages: [{ ...p, data: { ...p.data, edges } }] });
    expect(warnings).toEqual(expect.arrayContaining(['Mermaid ER diagrams have no labels at a connector\'s ends; they were dropped.', 'Mermaid ER diagram connectors hold no line colors, label colors, or widths; they were dropped.']));
  });
});

describe('writing a many end with no minimum', () => {
  it('writes it as zero or more, with a warning', () => {
    const p = page('erDiagram\n  a ||--o{ b : has');
    const edges = p.data.edges.map((e) => ({ ...e, colors: { ...e.colors, markerStart: 'crow-many', markerEnd: 'crow-many' } }));
    const { text, warnings } = writeErDiagram({ pages: [{ ...p, data: { ...p.data, edges } }] });
    expect(text).toContain('a }o--o{ b : "has"');
    expect(warnings).toContain('Mermaid ER relationships have no many end without a minimum; it was written as zero or more.');
  });
});

describe('writing a dash its dashed line does not draw', () => {
  it('warns that it was written as the one it draws', () => {
    const doc = (dash: number[]) => ({ pages: [{ kind: 'graph' as const, id: 'p', width: 100, height: 100, data: {
      nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'a', to: 'b', colors: { dash } }],
    } }] });
    const message = 'Mermaid ER diagram lines draw one dash; other dashes were written as it.';
    expect(writeErDiagram(doc([10, 2])).warnings).toContain(message);
    expect(writeErDiagram(doc([4, 4])).warnings).not.toContain(message);
  });
});

describe('writing a box whose name is its header row', () => {
  it('names the entity by it', () => {
    const node: DataNode = { id: 'n1', rows: [{ kind: 'header', text: 'Order' }, { kind: 'field', label: 'int', value: 'id' }] };
    const { text } = writeErDiagram({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, data: { nodes: [node], edges: [] } }] });
    expect(text).toContain('Order');
    expect(text).toContain('int id');
  });
});

describe('an explicit top-to-bottom ER direction', () => {
  it('round-trips, and an unset one stays unset', () => {
    const first = page('erDiagram\n  direction TB\n  A ||--o{ B : has');
    expect(first.direction).toBe('down');
    expect(page(writeErDiagram({ pages: [first] }).text).direction).toBe('down');
    expect(page(writeErDiagram({ pages: [page('erDiagram\n  A ||--o{ B : has')] }).text).direction).toBeUndefined();
  });
});

describe('ER entity names', () => {
  const graph = (nodes: DataNode[], edges: { from: string; to: string }[] = []) =>
    ({ pages: [{ kind: 'graph' as const, id: 'p', width: 100, height: 100, data: {
      nodes, edges: edges.map((e) => ({ ...e, colors: { markerStart: 'crow-one', markerEnd: 'crow-one' } })),
    } }] });

  it('reads quoted and accented names at both ends of a relationship and in a declaration', () => {
    const p = page('erDiagram\n  ÉTUDIANT ||--o{ "Order Item" : suit\n  "Order Item" ||--|| 課程 : x\n  "Order Item" {\n    string sku PK\n  }');
    expect(p.data.nodes.map((n) => n.id)).toEqual(['ÉTUDIANT', 'Order Item', '課程']);
    expect(p.data.edges.map((e) => [e.from, e.to])).toEqual([['ÉTUDIANT', 'Order Item'], ['Order Item', '課程']]);
    expect(node('erDiagram\n  "Order Item" {\n    string sku PK\n  }', 'Order Item').rows).toHaveLength(3);
  });

  it('reads a quoted name with an alias, classes, and a block', () => {
    const text = 'erDiagram\n  "a b"["Label"]:::red {\n    int id\n  }\n  classDef red fill:#ff0000';
    expect(node(text, 'a b')).toMatchObject({ rows: [{ kind: 'label', text: 'Label' }, { kind: 'divider' }, { kind: 'field', label: 'int' }], colors: { fill: '#ff0000' } });
    expect(node('erDiagram\n  "a b":::red\n  classDef red fill:#ff0000', 'a b').colors).toEqual({ fill: '#ff0000' });
    expect(node('erDiagram\n  A:::red ||--o{ B : x\n  classDef red fill:#ff0000', 'A').colors).toEqual({ fill: '#ff0000' });
  });

  it('round-trips order--item, declared and related, under its own id', () => {
    const doc = graph([{ id: 'order--item', rows: [{ kind: 'label', text: 'order--item' }, { kind: 'divider' }, { kind: 'field', label: 'int', value: 'id' }] }, { id: 'b' }], [{ from: 'order--item', to: 'b' }]);
    const { text, warnings } = writeErDiagram(doc);
    expect(text).toContain('  order--item {');
    expect(text).toContain('  order--item ||--|| b');
    expect(warnings).toEqual([]);
    const back = page(text);
    expect(back.data.nodes.map((n) => n.id)).toEqual(['order--item', 'b']);
    expect(back.data.edges.map((e) => [e.from, e.to])).toEqual([['order--item', 'b']]);
  });

  it('round-trips a styled name holding a space, its colors by a class since style takes no quoted name', () => {
    const doc = graph([{ id: 'my entity', colors: { fill: '#ff0000' } }, { id: 'b', colors: { fill: '#00ff00' } }], [{ from: 'my entity', to: 'b' }]);
    const { text, warnings } = writeErDiagram(doc);
    expect(text).toContain('  "my entity":::es1\n');
    expect(text).toContain('  classDef es1 fill:#ff0000');
    expect(text).toContain('  style b fill:#00ff00');
    expect(warnings).toEqual([]);
    const back = page(text);
    expect(back.data.nodes.map((n) => [n.id, n.colors])).toEqual([['my entity', { fill: '#ff0000' }], ['b', { fill: '#00ff00' }]]);
    expect(back.data.edges.map((e) => [e.from, e.to])).toEqual([['my entity', 'b']]);
  });

  it('quotes a bare name Mermaid would lex as a keyword, and cleans one no quote holds, with a warning', () => {
    const { text, warnings } = writeErDiagram(graph([{ id: 'user' }, { id: 'say "hi"' }]));
    expect(text).toContain('  "user"\n');
    expect(text).toContain('  say_hi["say #quot;hi#quot;"]');
    expect(warnings).toContain('Mermaid ER entity names hold no quote, %, backslash, or line break; ids with one were written cleaned.');
    expect(page(text).data.nodes.map((n) => n.id)).toEqual(['user', 'say_hi']);
  });
});

describe('an attribute block on one line', () => {
  const attrs = (text: string) => parseErDiagram(text).stmts.flatMap((s) => (s.kind === 'entity' ? s.attributes : []));

  it('reads the README\'s line, several attributes on a line, and a } after the last', () => {
    expect(attrs('erDiagram\n  A { type name PK, FK "comment" }')).toEqual([{ type: 'type', name: 'name', keys: ['PK', 'FK'], comment: 'comment' }]);
    expect(attrs('erDiagram\n  A {\n    string a PK int b\n    date c }')).toEqual([
      { type: 'string', name: 'a', keys: ['PK'] }, { type: 'int', name: 'b', keys: [] }, { type: 'date', name: 'c', keys: [] },
    ]);
    expect(attrs('erDiagram\n  A { string a "has a } in it" }\n  B')).toEqual([{ type: 'string', name: 'a', keys: [], comment: 'has a } in it' }]);
    expect(page('erDiagram\n  A { string a }\n  B').data.nodes.map((n) => n.id)).toEqual(['A', 'B']);
  });

  it('names the line of an attribute it cannot read', () => {
    expect(() => parseErDiagram('erDiagram\nA { string a\nint\n}')).toThrow(/^Mermaid, line 3: cannot read "int" as an attribute/);
    expect(() => parseErDiagram('erDiagram\nA { string a')).toThrow('Mermaid, line 2: entity A is never closed');
  });

  it('writes only rows that read back as one attribute inside the block', () => {
    const { text, warnings } = writeErDiagram({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, data: { nodes: [{ id: 'A', rows: [
      { kind: 'label', text: 'A' }, { kind: 'field', label: 'int', value: 'id' }, { kind: 'field', label: 'int', value: 'a}' }, { kind: 'field', label: 'int', value: 'a int b' },
    ] }], edges: [] } }] });
    expect(text).toBe('erDiagram\n  A {\n    int id\n  }\n');
    expect(warnings).toContain('Mermaid ER attributes are a type, a name, keys, and a quoted comment; rows that are not were dropped.');
  });
});

describe('an entity whose first row is a field', () => {
  it('is named by its id and writes the field as an attribute', () => {
    const { text, warnings } = writeErDiagram({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, data: {
      nodes: [{ id: 'customer', rows: [{ kind: 'field', label: 'string', value: 'email' }] }], edges: [],
    } }] });
    expect(text).toBe('erDiagram\n  customer {\n    string email\n  }\n');
    expect(warnings).toEqual([]);
    expect(node(text, 'customer').rows).toEqual([{ kind: 'label', text: 'customer' }, { kind: 'divider' }, { kind: 'field', label: 'string', value: 'email' }]);
  });
});
