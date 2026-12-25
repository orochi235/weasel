import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { DataNode } from '@weasel-js/diagram';
import { onlyPage, sortedPage } from '../../testing/samePage';
import { documentSpecs } from '../../toScene';
import { parseClassDiagram } from './parse';
import { readClassDiagram } from './read';
import { classParts, writeClassDiagram } from './write';

const SHOP = readFileSync(join(__dirname, '..', '..', '__fixtures__', 'mermaid', 'class', 'shop.mmd'), 'utf8');
const page = (text: string) => onlyPage(readClassDiagram(text).document);
const node = (text: string, id: string) => page(text).data.nodes.find((n) => n.id === id) as DataNode;
const edge = (text: string, from: string, to: string) => page(text).data.edges.find((e) => e.from === from && e.to === to)!;

describe('reading a Mermaid class diagram', () => {
  it('warns that front matter other than the title was dropped, as it does for a directive', () => {
    const { warnings } = readClassDiagram('---\ntitle: T\nconfig:\n  theme: dark\n---\nclassDiagram\n  class A');
    expect(warnings).toEqual(['Mermaid front matter other than the title was dropped.']);
    expect(readClassDiagram('---\ntitle: T\n---\nclassDiagram\n  class A').warnings).toEqual([]);
  });

  it('reads a page of notation class, named and run as the file says', () => {
    expect(page(SHOP)).toMatchObject({ name: 'Shop model', direction: 'right', notation: 'class' });
  });

  it('reads a class as its annotations and name, a divider, attributes, a divider, and methods', () => {
    expect(node(SHOP, 'Order').rows).toEqual([
      { kind: 'label', text: '<<entity>>' }, { kind: 'label', text: 'Order' }, { kind: 'divider' },
      { kind: 'label', text: '+int id' }, { kind: 'label', text: '-Date placed' }, { kind: 'divider' },
      { kind: 'label', text: '+total() Money' },
    ]);
    expect(node(SHOP, 'Repository').rows!.slice(0, 2)).toEqual([{ kind: 'label', text: '<<interface>>' }, { kind: 'label', text: 'Repository<T>' }]);
    expect(node(SHOP, 'Money').rows).toEqual([
      { kind: 'label', text: '<<value>>' }, { kind: 'label', text: 'Money value' }, { kind: 'divider' },
      { kind: 'label', text: '+int cents' }, { kind: 'divider' }, { kind: 'label', text: '+add(other Money) Money' },
    ]);
    expect(node(SHOP, 'LineItem').rows).toEqual([{ kind: 'label', text: 'LineItem' }, { kind: 'divider' }, { kind: 'divider' }]);
  });

  it('reads each relation\'s ends and line, its label, and its cardinalities as end labels', () => {
    expect(edge(SHOP, 'Customer', 'Order')).toMatchObject({ label: 'places', endLabels: { from: '1', to: '0..*' } });
    expect(edge(SHOP, 'Customer', 'Order').colors).toBeUndefined();
    expect(edge(SHOP, 'Order', 'LineItem').colors).toEqual({ markerStart: 'diamond', markerEnd: null });
    expect(edge(SHOP, 'Order', 'Address').colors).toEqual({ markerStart: 'diamond-hollow', markerEnd: null });
    expect(edge(SHOP, 'Repository', 'OrderRepository').colors).toEqual({ dash: [4, 4], markerStart: 'triangle-hollow', markerEnd: null });
    expect(edge(SHOP, 'Entity', 'Order').colors).toEqual({ markerStart: 'triangle-hollow', markerEnd: null });
    expect(edge(SHOP, 'Invoice', 'Order').colors).toEqual({ dash: [4, 4], markerEnd: 'arrow-open' });
    expect(edge(SHOP, 'Payment', 'Invoice').colors).toEqual({ markerEnd: null });
    expect(edge(SHOP, 'Order', 'Money').colors).toEqual({ dash: [4, 4], markerEnd: null });
    expect(edge('classDiagram\nA --|> B', 'A', 'B').colors).toEqual({ markerEnd: 'triangle-hollow' });
  });

  it('reads an o right after a relation\'s line as the start of the id it begins, not as a head', () => {
    expect(edge('classDiagram\na --obj', 'a', 'obj').colors).toEqual({ markerEnd: null });
    expect(edge('classDiagram\na ..obj', 'a', 'obj').colors).toEqual({ dash: [4, 4], markerEnd: null });
    expect(edge('classDiagram\na --o b', 'a', 'b').colors).toEqual({ markerEnd: 'diamond-hollow' });
    expect(edge('classDiagram\na --o"1" b', 'a', 'b').colors).toEqual({ markerEnd: 'diamond-hollow' });
  });

  it('throws on a namespace sharing a class\'s name', () => {
    expect(() => readClassDiagram('classDiagram\n  namespace Shapes {\n    class Circle\n  }\n  Shapes <|-- Circle')).toThrow('Mermaid, line 2: "Shapes" names both a namespace and a class');
    expect(() => readClassDiagram('classDiagram\n  class Shapes\n  namespace Shapes {\n    class Circle\n  }')).toThrow('Mermaid, line 3: "Shapes" names both');
  });

  it('reads namespaces as containers, notes as note shapes, and styles as colors', () => {
    const p = page(SHOP);
    expect(p.data.containers).toEqual([{ id: 'billing', role: 'container', label: 'billing', members: ['Invoice', 'Payment'] }]);
    expect(p.data.nodes.filter((n) => n.outline === 'note').map((n) => n.lines)).toEqual([['Prices are in cents'], ['Registered', 'shoppers only']]);
    expect(edge(SHOP, 'note-2', 'Customer').colors).toEqual({ dash: [4, 4], markerEnd: null });
    expect(node(SHOP, 'Customer').colors).toEqual({ fill: '#ffeecc', stroke: '#aa6600' });
    expect(node(SHOP, 'Payment').colors).toEqual({ fill: '#ddffdd' });
  });

  it('warns of what it drops', () => {
    expect(readClassDiagram(SHOP).warnings).toEqual([
      'Mermaid statements a diagram does not hold were dropped: click.', 'Mermaid accessible titles were dropped; the page is named by the title.',
    ]);
    expect(readClassDiagram('---\ntitle: T\n---\nclassDiagram\naccTitle: A\naccDescr: D\nclass A').warnings).toEqual([
      'Mermaid accessible descriptions were dropped.', 'Mermaid accessible titles were dropped; the page is named by the title.',
    ]);
  });

  it('names the line it cannot read', () => {
    expect(() => parseClassDiagram('classDiagram\nclass A {\n+x')).toThrow('Mermaid, line 2: class A is never closed');
    expect(() => parseClassDiagram('classDiagram\nA ==> B')).toThrow(/^Mermaid, line 2: cannot read "A ==> B"/);
    expect(() => parseClassDiagram('classDiagram\nnamespace N {\nclass A')).toThrow('Mermaid, line 2: a block opened here is never closed');
  });

  it('gives a note an id no class holds', () => {
    const read = readClassDiagram('classDiagram\nclass note-1\nnote "hi"');
    expect(onlyPage(read.document).data.nodes.map((n) => n.id)).toEqual(['note-1', 'note-2']);
    expect(() => documentSpecs(read.document)).not.toThrow();
  });
});

describe('writing a Mermaid class diagram', () => {
  it('round-trips the fixture: text to page to text to page', () => {
    const first = page(SHOP);
    const text = writeClassDiagram({ pages: [first] }).text;
    expect(sortedPage(page(text))).toEqual(sortedPage(first));
    expect(writeClassDiagram({ pages: [page(text)] }).text).toBe(text);
  });

  it('writes members in a block, generics as tildes, and relations with their cardinalities', () => {
    const text = writeClassDiagram({ pages: [page(SHOP)] }).text;
    expect(text).toContain('  class Repository~T~ {\n    <<interface>>\n    +find(id int) T\n');
    expect(text).toContain('  Customer "1" --> "0..*" Order : places');
    expect(text).toContain('  Repository <|.. OrderRepository');
    expect(text).toContain('  note for Customer "Registered\\nshoppers only"');
  });

  it('reads and writes nested generics, in a class and a relation', () => {
    const read = readClassDiagram('classDiagram\n  class Foo~List~int~~\n  Foo~List~int~~ --> Bar');
    const p = onlyPage(read.document);
    expect(classParts(p.data.nodes.find((n) => n.id === 'Foo')!).name).toBe('Foo<List<int>>');
    expect(p.data.edges).toMatchObject([{ from: 'Foo', to: 'Bar' }]);
    expect(writeClassDiagram(read.document).text).toContain('  class Foo~List~int~~\n');
  });

  it('writes ids holding a hyphen, and namespaces holding a dot, as themselves, as it reads them', () => {
    const { text, warnings } = writeClassDiagram(readClassDiagram('classDiagram\n  namespace com.example {\n    class my-class\n  }').document);
    expect(text).toContain('  namespace com.example {\n    class my-class\n');
    expect(warnings).toEqual([]);
  });

  it('warns that an open arrow on a solid line, or a filled one on a dashed line, was written as its line\'s', () => {
    const write = (edge: object) => writeClassDiagram({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, data: {
      nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'a', to: 'b', ...edge }],
    } }] }).warnings;
    const warning = 'Mermaid class relations draw an open arrow on a dashed line and a filled one on a solid line; other arrows were written as their line\'s.';
    expect(write({ colors: { markerEnd: 'arrow-open' } })).toContain(warning);
    expect(write({ colors: { markerEnd: 'arrow', dash: [4, 4] } })).toContain(warning);
    expect(write({ colors: { markerEnd: 'arrow-open', dash: [4, 4] } })).not.toContain(warning);
    expect(write({})).not.toContain(warning);
  });

  it('writes a plain box\'s lines as a class, warning of ends it has no head for', () => {
    const { text, warnings } = writeClassDiagram({ pages: [{
      kind: 'graph', id: 'p', width: 100, height: 100,
      data: { nodes: [{ id: 'a', lines: ['A', 'x', 'go()'] }, { id: 'b' }], edges: [{ from: 'a', to: 'b', colors: { markerEnd: 'circle' } }] },
    }] });
    expect(text).toContain('class a["A"] {\n    x\n    go()\n  }');
    expect(text).toContain('a --> b');
    expect(warnings).toContain('Mermaid class diagrams have only UML ends; others were written as arrows.');
  });

  it('writes an end named for an Object.prototype member as an arrow', () => {
    const { text } = writeClassDiagram({ pages: [{
      kind: 'graph', id: 'p', width: 100, height: 100, data: { nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'a', to: 'b', colors: { markerEnd: 'toString' } }] },
    }] });
    expect(text).toContain('a --> b');
  });

  it('keeps a class\'s name when its id is written cleaned', () => {
    const text = writeClassDiagram({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, data: { nodes: [{ id: 'my class', lines: ['my class'] }], edges: [] } }] }).text;
    expect(page(text).data.nodes[0]!.rows).toContainEqual({ kind: 'label', text: 'my class' });
  });

  it('writes a note joined to a class by a connector from the class as that class\'s note', () => {
    const data = { nodes: [{ id: 'A' }, { id: 'n', outline: 'note' as const, lines: ['hi'] }], edges: [{ from: 'A', to: 'n' }] };
    const text = writeClassDiagram({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, data }] }).text;
    expect(text).toContain('  note for A "hi"');
  });

  it('writes a note whose text is in its rows', () => {
    const text = writeClassDiagram({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, data: { nodes: [{ id: 'n', outline: 'note', rows: [{ kind: 'label', text: 'remember' }] }], edges: [] } }] }).text;
    expect(text).toContain('  note "remember"');
  });

  it('writes a note joined only to another note on its own, with a warning, not as a note for it', () => {
    const { text, warnings } = writeClassDiagram({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, data: {
      nodes: [{ id: 'a', outline: 'note', lines: ['one'] }, { id: 'b', outline: 'note', lines: ['two'] }], edges: [{ from: 'a', to: 'b' }],
    } }] });
    expect(text).toContain('  note "one"\n  note "two"\n');
    expect(page(text).data.nodes.every((n) => n.outline === 'note')).toBe(true);
    expect(warnings).toContain('Mermaid notes join one class; their other connectors were dropped.');
  });

  it('warns that note and namespace colors, and a note\'s namespace, were dropped', () => {
    const { text, warnings } = writeClassDiagram({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, data: {
      nodes: [{ id: 'a', lines: ['a'] }, { id: 'n', outline: 'note', lines: ['hi'], colors: { fill: '#ff0000' } }], edges: [],
      containers: [{ id: 'ns', role: 'container', label: 'ns', members: ['a', 'n'], colors: { fill: '#00ff00' } }],
    } }] });
    expect(text).not.toContain('style');
    expect(warnings).toEqual(expect.arrayContaining([
      'Mermaid class diagrams style only classes; note and namespace colors were dropped.',
      'Mermaid class notes stand outside namespaces; notes in one were written at the top level.',
    ]));
  });

  it('keeps a backslash and the n after it in a note line', () => {
    const text = writeClassDiagram({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, data: { nodes: [{ id: 'n', outline: 'note', lines: ['C:\\new', 'two'] }], edges: [] } }] }).text;
    expect(page(text).data.nodes[0]!.lines).toEqual(['C:\\new', 'two']);
  });

  it('drops a connector to a namespace, with a warning, rather than name a class for it', () => {
    const { text, warnings } = writeClassDiagram({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, data: {
      nodes: [{ id: 'a' }, { id: 'b' }, { id: 'n', outline: 'note', lines: ['hi'] }], edges: [{ from: 'b', to: 'g' }, { from: 'n', to: 'g' }],
      containers: [{ id: 'g', role: 'container', members: ['a'] }],
    } }] });
    expect(page(text).data.nodes.map((n) => n.id).sort()).toEqual(['a', 'b', 'note-1']);
    expect(page(text).data.edges).toEqual([]);
    expect(warnings).toContain('Mermaid class relations join classes; connectors to namespaces were dropped.');
  });
});

/** A one-class page whose box has `rows`. */
const boxed = (rows: DataNode['rows']) => {
  const p = page('classDiagram\n  class Foo');
  return { pages: [{ ...p, data: { ...p.data, nodes: [{ ...p.data.nodes[0]!, rows }] } }] };
};

describe('writing a class box Mermaid would read back otherwise', () => {
  it('quotes a generic name whose tildes would not read back as its angle brackets', () => {
    for (const name of ['Foo<List<?>>', 'Foo<Map<Ä>>', 'Foo<List<[int]>>', 'Foo<List<K>V>']) {
      const back = readClassDiagram(writeClassDiagram(boxed([{ kind: 'label', text: name }])).text);
      expect(classParts(onlyPage(back.document).data.nodes[0]!).name).toBe(name);
    }
  });

  it('drops a member row Mermaid reads as an annotation, with a warning', () => {
    const { text, warnings } = writeClassDiagram(boxed([{ kind: 'label', text: 'Foo' }, { kind: 'divider' }, { kind: 'label', text: '<<x>>' }, { kind: 'label', text: 'y' }]));
    expect(classParts(onlyPage(readClassDiagram(text).document).data.nodes[0]!).annotations).toEqual([]);
    expect(warnings).toContain('Mermaid class members are lines of text; blank ones, and ones it reads as comments, a closing brace, or an annotation, were dropped.');
  });

  it('warns that a method with no parentheses reads back as an attribute', () => {
    const rows: DataNode['rows'] = [{ kind: 'label', text: 'Foo' }, { kind: 'divider' }, { kind: 'label', text: 'a' }, { kind: 'divider' }, { kind: 'label', text: 'run' }];
    expect(writeClassDiagram(boxed(rows)).warnings).toContain('Mermaid reads a member without parentheses as an attribute; such methods read back as attributes.');
  });
});

describe('writing connector parts Mermaid class diagrams hold no place for', () => {
  it('warns that they were dropped', () => {
    const p = page('classDiagram\n  a --> b');
    const edges = p.data.edges.map((e) => ({ ...e, endLabels: { from: '1' }, colors: { ...e.colors, stroke: '#f00', label: '#00f', width: 3 } }));
    const { warnings } = writeClassDiagram({ pages: [{ ...p, data: { ...p.data, edges } }] });
    expect(warnings).toEqual(expect.arrayContaining(['Mermaid class diagram connectors hold no line colors, label colors, or widths; they were dropped.']));
  });
});

describe('writing a dash its dashed line does not draw', () => {
  it('warns that it was written as the one it draws', () => {
    const doc = (dash: number[]) => ({ pages: [{ kind: 'graph' as const, id: 'p', width: 100, height: 100, data: {
      nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'a', to: 'b', colors: { dash } }],
    } }] });
    const message = 'Mermaid class diagram lines draw one dash; other dashes were written as it.';
    expect(writeClassDiagram(doc([10, 2])).warnings).toContain(message);
    expect(writeClassDiagram(doc([4, 4])).warnings).not.toContain(message);
  });
});

describe('writing a box whose name is its header row', () => {
  it('names the class by it', () => {
    const node: DataNode = { id: 'n1', rows: [{ kind: 'header', text: 'Order' }, { kind: 'label', text: 'id: int' }] };
    expect(classParts(node)).toMatchObject({ name: 'Order', attributes: ['id: int'] });
  });
});

describe('a class name written as <<…>>', () => {
  it('reads back as the name, with no annotation added', () => {
    const back = page(writeClassDiagram(readClassDiagram('classDiagram\n  class A["<<x>>"]').document).text);
    expect(classParts(back.data.nodes[0]!)).toMatchObject({ name: '<<x>>', annotations: [] });
  });

  it('is the name after a class\'s annotations', () => {
    const n: DataNode = { id: 'A', rows: [{ kind: 'label', text: '<<interface>>' }, { kind: 'label', text: '<<Service>>' }] };
    expect(classParts(n)).toMatchObject({ name: '<<Service>>', annotations: ['interface'] });
  });
});

describe('a class box\'s name lines past the first', () => {
  it('are kept as members whether or not the box has two dividers', () => {
    const rows = (dividers: number): DataNode['rows'] => [
      { kind: 'label', text: 'A' }, { kind: 'label', text: 'B' }, { kind: 'divider' }, { kind: 'label', text: 'x' },
      ...(dividers > 1 ? [{ kind: 'divider' } as const] : []), { kind: 'label', text: 'm()' },
    ];
    expect(classParts({ id: 'A', rows: rows(2) })).toMatchObject({ attributes: ['B', 'x'], methods: ['m()'] });
    expect(classParts({ id: 'A', rows: rows(1) })).toMatchObject({ attributes: ['B', 'x'], methods: ['m()'] });
  });
});

describe('a class note holding an ampersand before a backslash', () => {
  it('reads back as written', () => {
    const doc = { pages: [{ kind: 'graph' as const, id: 'p', width: 400, height: 300, data: { nodes: [{ id: 'n', outline: 'note' as const, lines: ['R&\\D'] }], edges: [] } }] };
    expect(page(writeClassDiagram(doc).text).data.nodes[0]!.lines).toEqual(['R&\\D']);
  });
});

describe('a generic whose inner type starts with a letter outside ASCII', () => {
  it('reads and writes its tildes as the brackets they stand for', () => {
    const read = readClassDiagram('classDiagram\n  class Index~List~客户~~');
    expect(classParts(onlyPage(read.document).data.nodes[0]!).name).toBe('Index<List<客户>>');
    expect(writeClassDiagram(read.document).text).toContain('  class Index~List~客户~~\n');
  });

  it('is quoted when a > stands right before such a letter, which would read as an opening', () => {
    const name = 'Foo<List<K>客>';
    const { text } = writeClassDiagram(boxed([{ kind: 'label', text: name }]));
    expect(text).toContain('class Foo["');
    expect(classParts(onlyPage(readClassDiagram(text).document).data.nodes[0]!).name).toBe(name);
  });
});

describe('a class annotation holding a line break', () => {
  it('is written as one annotation on one line, with a warning, and the name stays the name', () => {
    const rows: DataNode['rows'] = [{ kind: 'label', text: '<<service\ninternal>>' }, { kind: 'label', text: 'Customer' }, { kind: 'divider' }, { kind: 'divider' }];
    expect(classParts({ id: 'Foo', rows })).toMatchObject({ annotations: ['service\ninternal'], name: 'Customer', attributes: [] });
    const { text, warnings } = writeClassDiagram(boxed(rows));
    expect(warnings).toContain('Mermaid class diagram annotation text holds one line; line breaks were written as spaces.');
    const back = classParts(onlyPage(readClassDiagram(text).document).data.nodes[0]!);
    expect(back).toMatchObject({ annotations: ['service internal'], name: 'Customer', attributes: [], methods: [] });
  });
});

describe('a note connector written as note for', () => {
  const NOTE_LOSS = 'Mermaid joins a class note to its class by a plain dashed line; note connectors\' labels, end labels, arrowheads, and other lines were dropped.';
  const write = (edge: object) => writeClassDiagram({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, data: {
    nodes: [{ id: 'A' }, { id: 'n', outline: 'note', lines: ['hi'] }], edges: [{ from: 'n', to: 'A', ...edge }],
  } }] });

  it('warns that its label, end labels, arrowheads, or line were dropped', () => {
    const plain = { colors: { dash: [4, 4], markerEnd: null } };
    for (const edge of [
      { ...plain, label: 'review before release' },
      { ...plain, endLabels: { to: '1' } },
      { colors: { dash: [4, 4] } },
      { colors: { dash: [4, 4], markerEnd: null, markerStart: 'diamond' } },
      { colors: { markerEnd: null } },
      {},
    ]) {
      const { text, warnings } = write(edge);
      expect(text).toContain('  note for A "hi"');
      expect(warnings).toContain(NOTE_LOSS);
    }
    expect(write(plain).warnings).not.toContain(NOTE_LOSS);
  });

  it('gives no warning for one read from Mermaid', () => {
    expect(writeClassDiagram(readClassDiagram('classDiagram\n  class A\n  note for A "hi"').document).warnings).toEqual([]);
  });
});

describe('a collapsed class note', () => {
  it('is written open, its hidden rows kept, with only the written-open warning', () => {
    const { text, warnings } = writeClassDiagram({ pages: [{ kind: 'graph', id: 'p', width: 100, height: 100, data: {
      nodes: [{ id: 'n', outline: 'note', collapsed: true, rows: [
        { kind: 'header', text: 'Todo' }, { kind: 'label', text: 'ship it' }, { kind: 'field', label: 'owner', value: 'me' },
      ] }], edges: [],
    } }] });
    expect(page(text).data.nodes[0]!.lines).toEqual(['Todo', 'ship it', 'owner: me']);
    expect(warnings).toEqual(['Mermaid has no collapsed shapes; collapsed shapes were written open.']);
  });
});

describe('an explicit top-to-bottom direction', () => {
  it('round-trips, and an unset one stays unset', () => {
    const first = page('classDiagram\n  direction TB\n  class A');
    expect(first.direction).toBe('down');
    expect(page(writeClassDiagram({ pages: [first] }).text).direction).toBe('down');
    expect(page(writeClassDiagram({ pages: [page('classDiagram\n  class A')] }).text).direction).toBeUndefined();
  });
});

describe('a class named with a generic outside its declaration', () => {
  const name = (text: string, id: string) => classParts(page(text).data.nodes.find((n) => n.id === id)!).name;

  it('reads the generic at either end of a relation, spaces and nesting included, beside quoted cardinalities', () => {
    const text = 'classDiagram\n  Items~List of Item~ "1" --> "*" Owner~Map~K, V~~ : holds';
    expect([name(text, 'Items'), name(text, 'Owner')]).toEqual(['Items<List of Item>', 'Owner<Map<K, V>>']);
    expect(page(text).data.edges).toMatchObject([{ from: 'Items', to: 'Owner', label: 'holds', endLabels: { from: '1', to: '*' } }]);
    expect(name('classDiagram\n  Repository~User~ --> Store', 'Repository')).toBe('Repository<User>');
  });

  it('reads it on a member and a note target, and a declaration\'s generic wins before or after a mention', () => {
    expect(name('classDiagram\n  Items~T~ : +run()', 'Items')).toBe('Items<T>');
    expect(name('classDiagram\n  class Items\n  note for Items~T~ "n"', 'Items')).toBe('Items<T>');
    expect(name('classDiagram\n  class Items~A~\n  Items~B~ --> X', 'Items')).toBe('Items<A>');
    expect(name('classDiagram\n  Items~B~ --> X\n  class Items~A~', 'Items')).toBe('Items<A>');
  });
});

describe('a class first named inside a namespace by a statement other than its declaration', () => {
  const members = (text: string) => Object.fromEntries((page(text).data.containers ?? []).map((c) => [c.id, (c as { members?: string[] }).members ?? []]));

  it('belongs to that namespace, whether a member, an annotation, a relation or a note names it', () => {
    expect(members('classDiagram\n  namespace Tools {\n    A : +run()\n    <<service>> B\n    C --> D\n    note for E "n"\n  }')).toEqual({ Tools: ['A', 'B', 'C', 'D', 'E'] });
  });

  it('stays where a declaration puts it, before or after the mention, in another namespace or at the root', () => {
    expect(members('classDiagram\n  namespace Tools {\n    A --> B\n  }\n  namespace Other {\n    class B\n  }\n  class A')).toEqual({ Tools: [], Other: ['B'] });
    expect(readClassDiagram('classDiagram\n  namespace Tools {\n    A --> B\n  }\n  namespace Other {\n    class B\n  }').warnings).toEqual([]);
  });
});
