import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { diagramThemeFrom } from '@weasel-js/diagram';
import { laidOutPage } from '../../pageLayout';
import { onlyPage, sortedPage } from '../../testing/samePage';
import { parseKanban } from './parse';
import { readKanban } from './read';
import { writeKanban } from './write';

/** A million columns take about 3 s to read alone, so a loaded node needs more than the default 5 s. */
const MILLION_COLUMNS = 30_000;
const RELEASE = readFileSync(join(__dirname, '..', '..', '__fixtures__', 'mermaid', 'kanban', 'release.mmd'), 'utf8');
const page = (text: string) => onlyPage(readKanban(text).document);
const card = (id: string) => page(RELEASE).data.nodes.find((n) => n.id === id)!;

describe('reading a Mermaid kanban board', () => {
  it('reads a page of notation kanban: one pool, its lanes along x, a lane per column holding its cards', () => {
    const p = page(RELEASE);
    expect(p).toMatchObject({ name: 'Release board', notation: 'kanban' });
    expect(p.data.containers).toHaveLength(1);
    const pool = p.data.containers![0]!;
    expect(pool).toMatchObject({ id: 'board', role: 'pool', axis: 'x', label: 'Release board' });
    expect(pool.lanes).toEqual([
      { id: 'Todo', label: 'Todo', size: 220, laidOut: 220, members: ['card-1', 'docs'] },
      { id: 'column-2', label: 'In progress', size: 220, laidOut: 220, members: ['render'] },
      { id: 'review', label: 'Ready for review', size: 220, laidOut: 220, members: ['grammar', 'tests'] },
    ]);
    expect(pool.box).toMatchObject({ x: 40, y: 40, width: 660 });
  });

  it('sizes the board by a card\'s text as it reads, not as it is escaped', () => {
    const height = (text: string) => page(`kanban\n  todo\n    a[${text}]`).data.containers![0]!.box!.height;
    expect(height('#35;#35;#35;#35;#35;#35;#35;#35;#35;#35;')).toBe(height('##########'));
  });

  it('reads a card\'s text wrapped into rows, and its metadata as field rows', () => {
    expect(card('card-1').rows).toEqual([{ kind: 'label', text: 'Write the release notes' }]);
    expect(card('render').rows).toEqual([
      { kind: 'label', text: 'Make the renderer work in' }, { kind: 'label', text: 'every case, with room to' }, { kind: 'label', text: 'spare' },
    ]);
    expect(card('tests').rows).toEqual([
      { kind: 'label', text: 'Create parsing tests' }, { kind: 'field', label: 'ticket', value: 'MC-2038' },
      { kind: 'field', label: 'assigned', value: 'K.Sveidqvist' }, { kind: 'field', label: 'priority', value: 'High' },
    ]);
  });

  it('lays the cards out down their columns', () => {
    const laid = laidOutPage(page(RELEASE), { theme: diagramThemeFrom(undefined) });
    const at = (id: string) => laid.data.nodes.find((n) => n.id === id)!.at!;
    expect(at('docs').x).toBeCloseTo(at('card-1').x, 6);
    expect(at('docs').y).toBeGreaterThan(at('card-1').y);
    expect(at('render').x).toBeGreaterThan(at('docs').x + 180);
  });

  it('names the line it cannot read', () => {
    expect(() => parseKanban('kanban\n    card\n  column')).toThrow('Mermaid, line 2: a card comes before any column');
    expect(() => parseKanban('kanban\n  a\n    b[x]@{ priority }')).toThrow('Mermaid, line 3: cannot read "priority" as card metadata');
    expect(() => readKanban('kanban\n  a\n    a[x]')).toThrow('Mermaid, line 3: "a" names two items');
  });

  it('gives an anonymous card or column an id no item holds', () => {
    const p = page('kanban\n  [Todo]\n    card-2[Explicit]\n    [one]\n    [two]\n  column-1[Done]\n  [Later]');
    expect(p.data.nodes.map((n) => n.id)).toEqual(['card-2', 'card-1', 'card-3']);
    expect(p.data.containers![0]!.lanes!.map((l) => l.id)).toEqual(['column-2', 'column-1', 'column-3']);
  });
});

describe('writing a Mermaid kanban board', () => {
  it('round-trips the fixture: text to page to text to page', () => {
    const first = page(RELEASE);
    const text = writeKanban({ pages: [first] }).text;
    expect(sortedPage(page(text))).toEqual(sortedPage(first));
    expect(writeKanban({ pages: [page(text)] }).text).toBe(text);
  });

  it('writes columns and cards from lanes and their shapes, metadata from field rows, and no id it made up', () => {
    const text = writeKanban({ pages: [page(RELEASE)] }).text;
    expect(text).toContain('kanban\n  Todo[Todo]\n    [Write the release notes]\n    docs[Blog about the new diagram]@{ priority: \'Very Low\' }\n  [In progress]\n');
    expect(text).toContain('    tests[Create parsing tests]@{ ticket: \'MC-2038\', assigned: \'K.Sveidqvist\', priority: \'High\' }\n');
  });

  it('writes an id that reads like one the reader makes up wherever the reader would not give it back, and kanban ids as written', () => {
    const board = (lanes: { id: string; members: string[] }[]) => ({ pages: [{
      kind: 'graph' as const, id: 'p', width: 100, height: 100,
      data: { nodes: lanes.flatMap((l) => l.members).map((id) => ({ id, lines: [id] })), edges: [], containers: [{ id: 'b', role: 'pool' as const, lanes }] },
    }] });
    const doc = board([{ id: 'column-7', members: ['card-2', 'card-3'] }, { id: 'column-2', members: ['todo-list', '2024', 'card-1'] }]);
    const text = writeKanban(doc).text;
    expect(text).toBe('kanban\n  column-7[column-7]\n    card-2[card-2]\n    card-3[card-3]\n  [column-2]\n    todo-list[todo-list]\n    2024[2024]\n    [card-1]\n');
    expect(sortedPage(page(text))).toEqual(sortedPage(page(writeKanban({ pages: [page(text)] }).text)));
    expect(page(text).data.nodes.map((n) => n.id)).toEqual(['card-2', 'card-3', 'todo-list', '2024', 'card-1']);
  });

  it('writes a closing bracket and character references in text as Mermaid references, so they read back as written', () => {
    const first = page('kanban\n  col[Todo #93; now]\n    t1[a #quot;b#quot; #35;lt;]');
    const text = writeKanban({ pages: [first] }).text;
    expect(text).toContain('col[Todo #93; now]\n    t1[a #quot;b#quot; #35;lt;]');
    expect(sortedPage(page(text))).toEqual(sortedPage(first));
  });

  it('warns of what a board does not hold', () => {
    const { warnings } = writeKanban({ pages: [{
      kind: 'graph', id: 'p', width: 100, height: 100,
      data: { nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ from: 'a', to: 'b' }], containers: [{ id: 'p', role: 'pool', lanes: [{ id: 'l', members: ['a'] }] }] },
    }] });
    expect(warnings).toEqual([
      'Mermaid kanban columns stand side by side; a pool stacking its lanes as rows was written as columns.',
      'Mermaid kanban cards sit in columns; shapes in none were dropped.', 'Mermaid kanban boards have no connectors; they were dropped.',
    ]);
  });

  it('reads a board of a million columns without overflowing the call stack', () => {
    const text = `kanban\n${Array.from({ length: 1_000_000 }, (_, i) => `  c${i}[Column]`).join('\n')}`;
    expect(() => readKanban(text)).not.toThrow();
  }, MILLION_COLUMNS);

  it('writes a metadata key of several words as one, with a warning, and a value on one line, so the board reads back', () => {
    const card = (label: string, value: string) => ({ pages: [{ kind: 'graph' as const, id: 'p', width: 100, height: 100, data: {
      nodes: [{ id: 'c', rows: [{ kind: 'label' as const, text: 'Fix' }, { kind: 'field' as const, label, value }] }], edges: [],
      containers: [{ id: 'b', role: 'pool' as const, axis: 'x' as const, lanes: [{ id: 'todo', label: 'Todo', members: ['c'] }] }],
    } }] });
    const one = writeKanban(card('assigned to', 'me'));
    expect(page(one.text).data.nodes[0]!.rows).toContainEqual({ kind: 'field', label: 'assigned_to', value: 'me' });
    expect(one.warnings).toContain('Mermaid kanban field names are one word; other characters in them were written as underscores.');
    expect(page(writeKanban(card('note', 'a\nb')).text).data.nodes[0]!.rows).toContainEqual({ kind: 'field', label: 'note', value: 'a b' });
  });
});

describe('writing a Mermaid kanban board\'s ids', () => {
  const doc = (nodes: object[], lanes: object[]) => ({ pages: [{ kind: 'graph' as const, id: 'p', width: 100, height: 100, data: {
    nodes, edges: [], containers: [{ id: 'board', role: 'pool', axis: 'x', lanes }],
  } as never }] });
  const ids = (text: string) => page(text).data.nodes.map((n) => n.id);

  it('keeps a card\'s id when a node the board drops holds an id the reader would mint', () => {
    const out = writeKanban(doc([{ id: 'card-1', lines: ['a'] }, { id: 'card-2', lines: ['b'] }, { id: 'card-3', lines: ['c'] }], [{ id: 'todo', members: ['card-1', 'card-3'] }]));
    expect(ids(out.text)).toEqual(['card-1', 'card-3']);
  });

  it('writes an id a flowchart reads as a keyword as it is, since a kanban reads it as an id', () => {
    const out = writeKanban(doc([{ id: 'end', lines: ['a'] }, { id: 'default', lines: ['b'] }], [{ id: 'class', members: ['end', 'default'] }]));
    expect(ids(out.text)).toEqual(['end', 'default']);
    expect(page(out.text).data.containers![0]!.lanes![0]!.id).toBe('class');
  });
});

describe('writing a Mermaid kanban board so its reader takes every item back', () => {
  const doc = (nodes: object[], lanes: object[]) => ({ pages: [{ kind: 'graph' as const, id: 'p', width: 100, height: 100, data: {
    nodes, edges: [], containers: [{ id: 'board', role: 'pool', axis: 'x', lanes }],
  } as never }] });

  it('gives a column and a card that share an id ids of their own', () => {
    const back = page(writeKanban(doc([{ id: 'a', lines: ['Card'] }], [{ id: 'a', label: 'Col', members: ['a'] }])).text);
    expect(back.data.nodes.map((n) => n.id)).toEqual(['a']);
    expect(back.data.containers![0]!.lanes!.map((l) => [l.label, l.members])).toEqual([['Col', ['a']]]);
  });

  it('gives two columns that share an id ids of their own', () => {
    const back = page(writeKanban(doc([], [{ id: 'x', label: 'One' }, { id: 'x', label: 'Two' }])).text);
    expect(back.data.containers![0]!.lanes!.map((l) => l.label)).toEqual(['One', 'Two']);
  });

  const RENAMED = 'Mermaid kanban ids are letters, digits, "_" or "-", one to an item; others were rewritten.';

  it('renames a column sharing a card\'s id to one no later column keeps, and warns', () => {
    const out = writeKanban(doc([{ id: 'todo', lines: ['Card'] }], [{ id: 'todo', label: 'A', members: ['todo'] }, { id: 'todo_2', label: 'B' }]));
    expect(page(out.text).data.containers![0]!.lanes!.map((l) => [l.id, l.label])).toEqual([['todo_3', 'A'], ['todo_2', 'B']]);
    expect(out.warnings).toEqual([RENAMED]);
  });

  it('warns of a written card\'s id it rewrites, and not of a dropped node\'s', () => {
    expect(writeKanban(doc([{ id: 'a b', lines: ['A'] }], [{ id: 'todo', members: ['a b'] }])).warnings).toEqual([RENAMED]);
    expect(writeKanban(doc([{ id: 'a', lines: ['A'] }, { id: 'x y', lines: ['B'] }], [{ id: 'todo', members: ['a'] }])).warnings)
      .toEqual(['Mermaid kanban cards sit in columns; shapes in none were dropped.']);
  });

  it('writes a card two columns list once, in the first, as the warning says', () => {
    for (const lanes of [[{ id: 'todo', members: ['a'] }, { id: 'doing', members: ['a'] }], [{ id: 'todo', members: ['a', 'a'] }]]) {
      const out = writeKanban(doc([{ id: 'a', lines: ['A'] }], lanes));
      const back = page(out.text);
      expect(back.data.nodes.map((n) => n.id)).toEqual(['a']);
      expect(back.data.containers![0]!.lanes![0]!.members).toEqual(['a']);
      expect(out.warnings).toContain('Mermaid kanban cards sit in one column; a card listed in more was written in the first only.');
    }
    const generated = page(writeKanban(doc([{ id: 'card-1', lines: ['A'] }], [{ id: 'l', members: ['card-1'] }, { id: 'm', members: ['card-1'] }])).text);
    expect(generated.data.nodes.map((n) => n.id)).toEqual(['card-1']);
  });

  it('keeps a card\'s text rows and blank rows the wrap would not make, as lines joined by <br>', () => {
    const rows = (lines: string[]) => page(writeKanban(doc([{ id: 'c', lines }], [{ id: 'todo', members: ['c'] }])).text).data.nodes[0]!.rows;
    const labels = (lines: string[]) => lines.map((text) => ({ kind: 'label', text }));
    const out = writeKanban(doc([{ id: 'c', lines: ['Design', 'Review'] }], [{ id: 'todo', members: ['c'] }]));
    expect(out.text).toContain('c[Design<br>Review]');
    expect(out.warnings).toEqual([]);
    expect(rows(['Design', 'Review'])).toEqual(labels(['Design', 'Review']));
    expect(rows(['A', '', 'B'])).toEqual(labels(['A', '', 'B']));
    expect(writeKanban(doc([{ id: 'c', lines: ['Make the renderer work in', 'every case'] }], [{ id: 'todo', members: ['c'] }])).text)
      .toContain('c[Make the renderer work in every case]');
  });

  it('warns of a card\'s row longer than the wrap, which reads back wrapped', () => {
    const out = writeKanban(doc([{ id: 'c', lines: ['Make the renderer work in every case, with room'] }], [{ id: 'todo', members: ['c'] }]));
    expect(out.warnings).toEqual(['Mermaid kanban cards wrap their text at 26 characters; rows that would not read back as they are were rewrapped.']);
  });

  it('reads back a metadata value holding a closing bracket and an opening brace', () => {
    const card = { id: 'c', rows: [{ kind: 'label', text: 'x' }, { kind: 'field', label: 'k', value: 'a]@{b' }] };
    const back = page(writeKanban(doc([card], [{ id: 'todo', members: ['c'] }])).text);
    expect(back.data.nodes[0]!.rows).toEqual([{ kind: 'label', text: 'x' }, { kind: 'field', label: 'k', value: 'a]@{b' }]);
  });
});
