import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { ActionsProvider, DepRegistryProvider } from '@weasel-js/routing/react';
import { DIAGRAM_JSON, DIAGRAM_MERMAID, type DiagramDocument } from '@weasel-js/diagram-formats';
import { defaultToastQueue } from '@weasel-js/ui/components/Toast';
import { App } from './App';
import { CHART_SCENE_KEY } from './chartPersistence';
import { chartPrefs } from './prefs';
import { withIcons } from './testIcons';

// Mounting the app and importing into it takes 1-4 s a test alone, and blows the 5 s default under a full fleet run.
vi.setConfig({ testTimeout: 20_000 });

/** An import lays out its diagram before the scene is stored, which outlasts waitFor's default second on a loaded node. */
const IMPORTED = { timeout: 15_000 };

const io = vi.hoisted(() => ({ saved: [] as { blob: Blob; name: string }[], picked: null as File | null }));
const extra = vi.hoisted(() => ({ warnings: [] as string[] }));

vi.mock('@weasel-js/storage', async (actual) => ({
  ...(await actual<typeof import('@weasel-js/storage')>()),
  downloadBlob: (blob: Blob, name: string) => { io.saved.push({ blob, name }); },
  pickFile: async () => io.picked,
}));
vi.mock('@weasel-js/diagram-formats', async (actual) => {
  const real = await actual<typeof import('@weasel-js/diagram-formats')>();
  return {
    ...real,
    readDocument: async (text: string, name?: string) => {
      const read = await real.readDocument(text, name);
      return { ...read, warnings: [...read.warnings, ...extra.warnings] };
    },
  };
});

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as { getContext: (...args: unknown[]) => unknown };
  proto.getContext = vi.fn(() => null);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
    { x: 0, y: 0, left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600, toJSON: () => ({}) },
  );
});
afterEach(() => {
  cleanup();
  io.saved.length = 0;
  io.picked = null;
  extra.warnings = [];
  act(() => defaultToastQueue.clear());
  chartPrefs().reset();
  localStorage.clear();
});

const DOC: DiagramDocument = {
  pages: [
    { kind: 'graph', id: 'one', name: 'First', width: 500, height: 400, data: { nodes: [{ id: 'a', lines: ['Alpha'], outline: 'diamond', at: { x: 40, y: 50 } }], edges: [] } },
    { kind: 'graph', id: 'two', width: 500, height: 400, data: { nodes: [{ id: 'b', lines: ['Beta'] }], edges: [] } },
  ],
  crossPageEdges: [{ id: 'ab', from: 'a', to: 'b' }],
};

const rowsOf = (menu: HTMLElement) => [...menu.querySelectorAll<HTMLElement>('[role^="menuitem"]')];

/** Opens File, then clicks each row in `path` in the menu the last click opened. */
function choose(...path: string[]): void {
  act(() => { fireEvent.click(within(screen.getByRole('menubar')).getByRole('menuitem', { name: 'File' })); });
  for (const row of path) {
    act(() => { fireEvent.click(rowsOf(screen.getAllByRole('menu').at(-1)!).find((el) => el.textContent?.startsWith(row))!); });
  }
}

const mount = () => render(<DepRegistryProvider><ActionsProvider><App /></ActionsProvider></DepRegistryProvider>, { wrapper: withIcons });

type Saved = { nodes: { id: string; parent?: string; page?: unknown; pose: { x: number; y: number } }[]; doc?: Record<string, unknown> };
const stored = (): Saved | null => JSON.parse(localStorage.getItem(CHART_SCENE_KEY) ?? 'null') as Saved | null;

describe('File › Import…', () => {
  it('replaces the chart with the file\'s pages and shapes', async () => {
    io.picked = new File([DIAGRAM_JSON.write!(DOC).text], 'flow.diagram.json');
    mount();
    choose('Import');
    await waitFor(() => expect(stored()?.nodes.map((n) => n.id)).toEqual(expect.arrayContaining(['a', 'b', 'ab'])), IMPORTED);
    expect(stored()!.nodes.filter((n) => n.page !== undefined).map((n) => n.id)).toEqual(['one', 'two']);
    const a = stored()!.nodes.find((n) => n.id === 'a')!;
    expect(a.parent).toBe('one');
    expect(a.pose).toMatchObject({ x: 40, y: 50 });
  });

  it('lays out a Mermaid flowchart, which carries no places', async () => {
    io.picked = new File(['flowchart LR\n  a[Alpha] --> b{Beta}\n  b --> c((Gamma))\n'], 'flow.mmd');
    mount();
    choose('Import');
    await waitFor(() => expect(stored()?.nodes.map((n) => n.id)).toEqual(expect.arrayContaining(['a', 'b', 'c'])), IMPORTED);
    const at = (id: string) => stored()!.nodes.find((n) => n.id === id)!.pose;
    expect(at('a').x).toBeLessThan(at('b').x);
    expect(at('b').x).toBeLessThan(at('c').x);
  });

  it.each([
    ['class', 'classDiagram\n  Animal <|-- Dog\n  Owner "1" --> "*" Dog : walks', ['Animal', 'Dog', 'Owner-Dog', 'Owner-Dog/label:from', 'Owner-Dog/label:to']],
    ['state', 'stateDiagram-v2\n  [*] --> Idle\n  state f <<fork>>\n  Idle --> f\n  f --> Run\n  Run --> [*]', ['[start]', 'Idle', 'f', 'Run', '[end]']],
    ['ER', 'erDiagram\n  CUSTOMER ||--o{ ORDER : places\n  ORDER {\n    int id PK\n  }', ['CUSTOMER', 'ORDER', 'CUSTOMER-ORDER']],
    ['mind map', 'mindmap\n  root((Plan))\n    Goals\n    Risks', ['root', 'n2', 'n3']],
    ['requirement', 'requirementDiagram\n  requirement r {\n    id: 1\n  }\n  element e {\n  }\n  e - satisfies -> r', ['r', 'e', 'e-r']],
    ['block', 'block-beta\n  columns 2\n  a b\n  block:g\n    c\n  end\n  a --> c', ['a', 'b', 'g', 'c', 'a-c']],
    ['architecture', 'architecture-beta\n  group g[G]\n  service a(server)[A] in g\n  service b[B]\n  a:R --> L:b', ['g', 'a', 'b', 'a-b']],
    ['C4', 'C4Context\n  Person(u, "User")\n  System_Boundary(sb, "Shop") {\n    System(s, "Store")\n  }\n  Rel(u, s, "Uses")', ['u', 'sb', 's', 'u-s']],
    ['kanban', 'kanban\n  todo[Todo]\n    t1[Write it]@{ priority: \'High\' }\n  done[Done]', ['board', 'todo', 'done', 't1']],
  ])('imports a Mermaid %s diagram as shapes laid out on a page', async (_kind, text, ids) => {
    io.picked = new File([text], 'diagram.mmd');
    mount();
    choose('Import');
    await waitFor(() => expect(stored()?.nodes.map((n) => n.id)).toEqual(expect.arrayContaining(ids)), IMPORTED);
  });

  it('opens a Mermaid xychart as a plot page, and exports it back as one', async () => {
    io.picked = new File(['xychart-beta\n  title "Sales"\n  x-axis [jan, feb]\n  bar [3, 7]\n'], 'sales.mmd');
    mount();
    choose('Import');
    await waitFor(() => expect(stored()?.nodes.map((n) => n.id)).toContain('page-1/plot'), IMPORTED);
    const root = stored()!.nodes.find((n) => n.id === 'page-1/plot') as unknown as { data: { plot: { data: unknown } } };
    expect(root.data.plot.data).toMatchObject({ kind: 'xychart', title: 'Sales', series: [{ kind: 'bar', values: [3, 7] }] });
    expect(stored()!.nodes.map((n) => n.id)).toContain('page-1/plot/bar:0:1');

    choose('Export', 'As Mermaid');
    await waitFor(() => expect(io.saved).toHaveLength(1));
    expect(io.saved[0]!.name).toBe('Sales.mmd');
    expect(await io.saved[0]!.blob.text()).toBe('xychart-beta\n  title "Sales"\n  x-axis [jan, feb]\n  bar [3, 7]\n');
  });

  it.each([
    ['gantt', 'gantt\n  dateFormat YYYY-MM-DD\n  section A\n  Plan :a1, 2024-01-01, 3d\n  Build :after a1, 2d', { sections: [{ name: 'A' }] }],
    ['timeline', 'timeline\n  title History\n  2002 : LinkedIn\n  2004 : Facebook : Google', { title: 'History' }],
    ['pie', 'pie showData\n  title Pets\n  "Dogs" : 386\n  "Cats" : 85', { showData: true, slices: [{ label: 'Dogs', value: 386 }, { label: 'Cats', value: 85 }] }],
    ['quadrant', 'quadrantChart\n  x-axis Low --> High\n  quadrant-1 Expand\n  A: [0.3, 0.6]', { points: [{ name: 'A', x: 0.3, y: 0.6 }] }],
    ['journey', 'journey\n  title Day\n  section Work\n    Make tea: 5: Me', { sections: [{ name: 'Work', tasks: [{ name: 'Make tea', score: 5, actors: ['Me'] }] }] }],
    ['gitgraph', 'gitGraph\n  commit id: "a"\n  branch dev\n  commit tag: "v1"\n  checkout main\n  merge dev', {
      commands: [
        { kind: 'commit', id: 'a' }, { kind: 'branch', name: 'dev' }, { kind: 'commit', tag: 'v1' }, { kind: 'checkout', name: 'main' },
        { kind: 'merge', branch: 'dev' },
      ],
    }],
    ['sankey', 'sankey-beta\nA,B,10\nB,C,4\n', { links: [{ source: 'A', target: 'B', value: 10 }, { source: 'B', target: 'C', value: 4 }] }],
    ['packet', 'packet-beta\n  0-15: "Source Port"\n  16-31: "Destination Port"', { fields: [{ start: 0, end: 15, label: 'Source Port' }, { start: 16, end: 31, label: 'Destination Port' }] }],
    ['radar', 'radar-beta\n  axis m["Math"], s["Science"]\n  curve a["Alice"]{85, 90}', { curves: [{ id: 'a', label: 'Alice', values: [85, 90] }] }],
  ])('opens a Mermaid %s as a plot page and exports it back as the same chart', async (kind, text, expected) => {
    io.picked = new File([text], 'chart.mmd');
    mount();
    choose('Import');
    await waitFor(() => expect(stored()?.nodes.map((n) => n.id)).toContain('page-1/plot'), IMPORTED);
    const root = stored()!.nodes.find((n) => n.id === 'page-1/plot') as unknown as { data: { plot: { data: { kind: string } } } };
    expect(root.data.plot.data).toMatchObject({ kind, ...expected });
    expect(stored()!.nodes.filter((n) => n.id.startsWith('page-1/plot/')).length).toBeGreaterThan(0);

    choose('Export', 'As Mermaid');
    await waitFor(() => expect(io.saved).toHaveLength(1));
    const { document } = await DIAGRAM_MERMAID.read!(await io.saved[0]!.blob.text());
    expect((document.pages[0] as { data: unknown }).data).toEqual(root.data.plot.data);
  });

  it.each([
    ['class', 'classDiagram\n  Animal <|-- Dog\n', 'classDiagram', ['Animal', 'Dog']],
    ['C4', 'C4Context\n  Person(u, "User")\n  System(s, "Store")\n  Rel(u, s, "Uses")\n', 'C4Context', ['u', 's']],
    ['block', 'block-beta\n  columns 2\n  a b\n  c:2\n', 'block-beta', ['a', 'b', 'c']],
  ])('exports a Mermaid %s diagram it imported back as the same kind', async (_kind, text, header, ids) => {
    io.picked = new File([text], 'diagram.mmd');
    mount();
    choose('Import');
    await waitFor(() => expect(stored()?.nodes.map((n) => n.id)).toEqual(expect.arrayContaining(ids)), IMPORTED);
    choose('Export', 'As Mermaid');
    await waitFor(() => expect(io.saved).toHaveLength(1));
    const lines = (await io.saved[0]!.blob.text()).split('\n').map((l) => l.trim());
    expect(lines).toContain(header);
    if (header === 'block-beta') expect(lines).toEqual(expect.arrayContaining(['columns 2', 'c:2']));
  });

  it('imports a Mermaid sequence diagram as one root holding its data, and its parts', async () => {
    io.picked = new File(['sequenceDiagram\n  Alice->>+Bob: Hello\n  Bob-->>-Alice: Hi\n'], 'hello.mmd');
    mount();
    choose('Import');
    await waitFor(() => expect(stored()?.nodes.map((n) => n.id)).toContain('page-1/sequence'), IMPORTED);
    const root = stored()!.nodes.find((n) => n.id === 'page-1/sequence') as unknown as { data: { diagram: { sequence: { participants: { id: string }[] } } } };
    expect(root.data.diagram.sequence.participants.map((p) => p.id)).toEqual(['Alice', 'Bob']);
    expect(stored()!.nodes.map((n) => n.id)).toEqual(expect.arrayContaining(['page-1/sequence/head:Alice', 'page-1/sequence/msg:m1']));
  });

  it('turns off File › Export\'s formats that cannot hold a sequence page once the chart has one', async () => {
    const offIn = (name: string) => {
      choose('Export');
      const row = rowsOf(screen.getAllByRole('menu').at(-1)!).find((el) => el.textContent?.startsWith(`As ${name}`));
      const off = row?.getAttribute('aria-disabled') === 'true';
      act(() => { fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' }); });
      act(() => { fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' }); });
      return off;
    };
    mount();
    expect(offIn('Graphviz DOT')).toBe(false);
    io.picked = new File(['sequenceDiagram\n  A->>B: x\n'], 'seq.mmd');
    choose('Import');
    await waitFor(() => expect(stored()?.nodes.map((n) => n.id)).toContain('page-1/sequence'), IMPORTED);
    expect(offIn('Graphviz DOT')).toBe(true);
    expect(offIn('Mermaid')).toBe(false);
    expect(offIn('Diagram JSON')).toBe(false);
  });

  it('asks a one-page format about the page in view alone, and a whole-document one about every page', () => {
    const offIn = (name: string) => {
      choose('Export');
      const row = rowsOf(screen.getAllByRole('menu').at(-1)!).find((el) => el.textContent?.startsWith(`As ${name}`));
      const off = row?.getAttribute('aria-disabled') === 'true';
      act(() => { fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' }); });
      act(() => { fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' }); });
      return off;
    };
    mount();
    act(() => { fireEvent.click(within(screen.getByRole('menubar')).getByRole('menuitem', { name: 'Page' })); });
    act(() => { fireEvent.click(rowsOf(screen.getAllByRole('menu').at(-1)!).find((el) => el.textContent?.startsWith('Add Page'))!); });
    const dialog = screen.getByRole('dialog', { name: 'Add Page' });
    act(() => { fireEvent.click(within(dialog).getByRole('option', { name: 'Sequence' })); });
    act(() => { fireEvent.click(within(dialog).getByRole('button', { name: 'Add' })); });
    expect(offIn('Graphviz DOT')).toBe(true);
    expect(offIn('Draw-style XML')).toBe(true);
    act(() => { fireEvent.click(screen.getAllByRole('tab')[0]!); });
    expect(offIn('Graphviz DOT')).toBe(false);
    expect(offIn('Draw-style XML')).toBe(true);
  });

  it('lists what the file had that a chart cannot hold in a toast', async () => {
    io.picked = new File([DIAGRAM_JSON.write!(DOC).text], 'flow.diagram.json');
    extra.warnings = ['A lost thing'];
    mount();
    choose('Import');
    expect(await screen.findByText('Imported with 1 warning')).toBeTruthy();
    expect(screen.getByText('A lost thing')).toBeTruthy();
  });

  it('says in a toast that a file no format reads could not be imported, and leaves the chart alone', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    io.picked = new File(['not a diagram'], 'notes.bin');
    mount();
    await waitFor(() => expect(stored()).not.toBeNull(), IMPORTED);
    const before = stored();
    choose('Import');
    expect(await screen.findByText('Could not import the file')).toBeTruthy();
    expect(stored()).toEqual(before);
    warn.mockRestore();
  });
});

describe('File › Export › As a diagram format', () => {
  it('downloads the whole chart in that format', async () => {
    mount();
    choose('Export', 'As Diagram JSON');
    await waitFor(() => expect(io.saved).toHaveLength(1));
    expect(io.saved[0]!.name).toBe('chart.diagram.json');
    const { document } = DIAGRAM_JSON.read!(await io.saved[0]!.blob.text()) as { document: DiagramDocument };
    expect(document.pages.map((p) => p.id)).toEqual(['page-1']);
  });

  it('says in a toast that a chart the format cannot write could not be exported', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const write = vi.spyOn(DIAGRAM_JSON, 'write').mockImplementation(() => { throw new Error('no room for it'); });
    mount();
    choose('Export', 'As Diagram JSON');
    expect(await screen.findByText('Could not export the chart')).toBeTruthy();
    expect(screen.getByText('no room for it')).toBeTruthy();
    expect(io.saved).toHaveLength(0);
    write.mockRestore();
    warn.mockRestore();
  });
});
