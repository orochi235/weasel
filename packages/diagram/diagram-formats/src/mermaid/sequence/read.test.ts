import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { findStep, type SeqMessage, type SequenceData } from '@weasel-js/diagram';
import { describe, expect, it } from 'vitest';
import type { SequencePage } from '../../document';
import { DIAGRAM_MERMAID } from '../format';
import { readMermaidSequence } from './read';

const CHECKOUT = readFileSync(join(__dirname, '..', '..', '__fixtures__', 'mermaid', 'sequence', 'checkout.mmd'), 'utf8');

const pageOf = (text: string) => readMermaidSequence(text).document.pages[0] as SequencePage;
const dataOf = (text: string): SequenceData => pageOf(text).data;
const message = (data: SequenceData, id: string) => findStep(data.steps, id) as SeqMessage;

describe('readMermaidSequence', () => {
  const page = pageOf(CHECKOUT);
  const { data } = page;

  it('reads participants with aliases, types, and boxes, and the title as the page name', () => {
    expect(page.kind).toBe('sequence');
    expect(page.name).toBe('Checkout');
    expect(data.participants.map((p) => [p.id, p.label, p.outline])).toEqual([
      ['U', 'Shopper', 'actor'], ['W', 'Web\napp', undefined], ['API', undefined, 'boundary'], ['DB', undefined, 'cylinder'],
      ['Q', 'Events', 'queue'], ['L', 'Ledger', undefined],
    ]);
    expect(data.boxes).toEqual([{ id: 'b1', label: 'Storefront', members: ['U', 'W'], colors: { fill: 'Aqua' } }]);
    expect(data.autonumber).toBe(3);
  });

  it('reads every arrow form', () => {
    const arrows = (text: string) => {
      const m = dataOf(`sequenceDiagram\nA${text}B: x`).steps[0] as SeqMessage;
      return [m.line, m.head, m.both ?? false, m.async ?? false];
    };
    expect(arrows('->')).toEqual(['solid', 'none', false, false]);
    expect(arrows('-->')).toEqual(['dashed', 'none', false, false]);
    expect(arrows('->>')).toEqual(['solid', 'arrow', false, false]);
    expect(arrows('-->>')).toEqual(['dashed', 'arrow', false, false]);
    expect(arrows('-x')).toEqual(['solid', 'cross', false, false]);
    expect(arrows('--x')).toEqual(['dashed', 'cross', false, false]);
    expect(arrows('-)')).toEqual(['solid', 'open', false, true]);
    expect(arrows('--)')).toEqual(['dashed', 'open', false, true]);
    expect(arrows('<<->>')).toEqual(['solid', 'arrow', true, false]);
    expect(arrows('<<-->>')).toEqual(['dashed', 'arrow', true, false]);
  });

  it('reads + and - as activating the target and deactivating the sender', () => {
    expect(message(data, 'm1')).toMatchObject({ from: 'U', to: 'W', activate: 'to', text: 'Place order' });
    const done = data.steps.find((s) => s.kind === 'message' && s.text === 'done') as SeqMessage;
    expect(done).toMatchObject({ from: 'W', to: 'U', deactivate: 'from' });
    expect(data.steps).toContainEqual({ kind: 'activate', participant: 'API' });
    expect(data.steps).toContainEqual({ kind: 'deactivate', participant: 'API' });
  });

  it('reads fragments with their sections, and rect as a colored region', () => {
    const types = data.steps.flatMap((s) => (s.kind === 'fragment' ? [[s.type, s.sections.map((sec) => sec.label ?? null)]] : []));
    expect(types).toEqual([
      ['alt', ['card accepted', 'declined']], ['loop', ['every 5s']], ['par', ['to shopper', 'to warehouse']],
      ['critical', ['charge', 'timeout']], ['opt', ['gift wrap']], ['break', ['out of stock']], ['region', [null]],
    ]);
    const region = data.steps.find((s) => s.kind === 'fragment' && s.type === 'region');
    expect(region).toMatchObject({ colors: { fill: 'rgb(200, 220, 255)' } });
  });

  it('reads notes, create, and destroy', () => {
    const notes = data.steps.flatMap((s) => (s.kind === 'note' ? [s] : []));
    expect(notes.at(-1)).toMatchObject({ over: ['U'], side: 'left', text: 'two\nlines' });
    expect(data.steps).toContainEqual({ kind: 'create', participant: 'L' });
    expect(data.steps).toContainEqual({ kind: 'destroy', participant: 'L' });
  });

  it('names a participant a message mentions first, in order', () => {
    expect(dataOf('sequenceDiagram\nB->>A: hi\nNote over C: x').participants.map((p) => p.id)).toEqual(['B', 'A', 'C']);
  });

  it('sizes the page to hold the layout', () => {
    expect(page.width).toBeGreaterThan(400);
    expect(page.height).toBeGreaterThan(400);
  });

  it('warns about what it drops', () => {
    const { warnings } = readMermaidSequence('%%{init: {}}%%\nsequenceDiagram\naccDescr: t\nautonumber 1 5\nlink A: Docs @ https://x\nA->>B: x');
    expect(warnings).toEqual(expect.arrayContaining([
      'Mermaid configuration directives were dropped.', 'Accessibility titles and descriptions were dropped.',
      'Autonumber steps other than 1 were dropped; messages count up by one.', 'Participant menus (links, properties, details) were dropped.',
    ]));
  });

  it('names the page by its accessible title where it has no title, as every Mermaid kind does', () => {
    expect(pageOf('sequenceDiagram\naccTitle: Login flow\nA->>B: x').name).toBe('Login flow');
    const titled = readMermaidSequence('sequenceDiagram\ntitle Login\naccTitle: Login flow\nA->>B: x');
    expect(titled.document.pages[0]!.name).toBe('Login');
    expect(titled.warnings).toEqual(['Mermaid accessible titles were dropped; the page is named by the title.']);
  });

  it('reads a quoted front matter title as every Mermaid kind does', () => {
    expect(pageOf('---\ntitle: "A \\"b\\""\n---\nsequenceDiagram\nA->>B: x').name).toBe('A "b"');
    expect(pageOf("---\ntitle: 'It''s'\n---\nsequenceDiagram\nA->>B: x").name).toBe("It's");
  });

  it('reads past a directive running over several lines, before the header or after it', () => {
    for (const text of [
      '%%{init: {\n  "theme": "dark"}}%%\nsequenceDiagram\nA->>B: x',
      'sequenceDiagram\n%%{init: {\n  "theme": "dark"}}%%\nA->>B: x',
    ]) {
      const { document, warnings } = readMermaidSequence(text);
      expect((document.pages[0] as SequencePage).data.steps).toHaveLength(1);
      expect(warnings).toContain('Mermaid configuration directives were dropped.');
    }
  });

  it('throws naming the line on what it cannot read', () => {
    expect(() => readMermaidSequence('sequenceDiagram\nA->>B: x\nwhat is this')).toThrow(/line 3/);
    expect(() => readMermaidSequence('sequenceDiagram\nend')).toThrow(/line 2: "end" closes nothing/);
    expect(() => readMermaidSequence('sequenceDiagram\nNote right of A,B: x')).toThrow(/line 2: a note right of stands beside one participant/);
    expect(() => readMermaidSequence('sequenceDiagram\nloop x\nelse y\nend')).toThrow(/line 3: "else" is not inside an alt/);
    expect(() => readMermaidSequence('sequenceDiagram\nA->>B: x\nalt y\nA->>B: z')).toThrow(/line 3: this alt is never closed/);
  });

  it('refuses a participant id holding a space wherever a statement names one, as a declaration does', () => {
    expect(() => readMermaidSequence('sequenceDiagram\nA B->>C: x')).toThrow('line 2: "A B" is not a participant id');
    expect(() => readMermaidSequence('sequenceDiagram\nA->>B C: x')).toThrow('line 2: "B C" is not a participant id');
    expect(() => readMermaidSequence('sequenceDiagram\n-->%% hi there')).toThrow('line 2: "%% hi there" is not a participant id');
    expect(() => readMermaidSequence('sequenceDiagram\nA->>B: x\nactivate A B')).toThrow('line 3: "A B" is not a participant id');
    expect(() => readMermaidSequence('sequenceDiagram\nNote over A B, C: x')).toThrow('line 2: "A B" is not a participant id');
  });

  it('keeps the semicolon closing a character reference that ends a line, dropping only a bare one', () => {
    const steps = dataOf('sequenceDiagram\nA->>B: say #quot;hi#quot;\nA->>B: two#lt;\nNote over A: a#35;;\nA->>B: plain;').steps;
    expect(steps.map((s) => (s as SeqMessage).text)).toEqual(['say "hi"', 'two<', 'a#', 'plain']);
  });

  it('ends a statement at a semicolon as at a line end, but not at one closing a character reference or in quoted metadata', () => {
    const texts = (text: string) => dataOf(text).steps.map((s) => (s as SeqMessage).text);
    expect(texts('sequenceDiagram; A->>B: Ready')).toEqual(['Ready']);
    expect(texts('sequenceDiagram\nA->>B: hi; B->>A: yo')).toEqual(['hi', 'yo']);
    expect(texts('sequenceDiagram\nA->>B: a #59; b &amp; c')).toEqual(['a ; b & c']);
    expect(dataOf('sequenceDiagram\nparticipant A@{ "alias": "x; y" }; A->>B: go').participants[0]).toEqual({ id: 'A', label: 'x; y' });
    expect(() => dataOf('sequenceDiagram junk')).toThrow('Mermaid, line 1: "junk" is not a sequence diagram statement');
    expect(() => dataOf('sequenceDiagram\nA->>B: x; junk')).toThrow('Mermaid, line 2: "junk" is not a sequence diagram statement');
  });

  it('is what the Mermaid format reads a sequenceDiagram as', async () => {
    const read = await DIAGRAM_MERMAID.read!(CHECKOUT);
    expect(read.document.pages[0]!.kind).toBe('sequence');
    expect(DIAGRAM_MERMAID.kinds).toContain('sequence');
  });

  it('names the line of a directive or an accDescr block never closed', () => {
    expect(() => readMermaidSequence('sequenceDiagram\n%%{init: {}\nA->>B: hi')).toThrow('Mermaid, line 2: a directive opened here is never closed');
    expect(() => readMermaidSequence('sequenceDiagram\naccDescr {\nA->>B: hi')).toThrow('Mermaid, line 2: an accDescr block is never closed');
  });
});

describe('naming a Mermaid sequence page', () => {
  it('skips an empty title statement for the front matter title, and warns of a front matter title or other key it drops', () => {
    expect(readMermaidSequence('---\ntitle: Checkout\n---\nsequenceDiagram\n  title\n  A->>B: hi').document.pages[0]!.name).toBe('Checkout');
    expect(readMermaidSequence('---\ntitle: Checkout\n---\nsequenceDiagram\n  title Pay\n  A->>B: hi').warnings)
      .toEqual(['The front matter title was dropped; the title statement names the chart.']);
    expect(readMermaidSequence('---\ntitle: Checkout\nfoo: 1\n---\nsequenceDiagram\n  A->>B: hi').warnings)
      .toEqual(['Mermaid front matter other than the title was dropped.']);
  });

  it('reads participant metadata as the YAML scalars every Mermaid metadata holds', () => {
    const declared = (meta: string) => dataOf(`sequenceDiagram\nparticipant A@{ ${meta} }`).participants[0];
    expect(declared('"type": "database", "alias": "say \\"hi\\""')).toEqual({ id: 'A', outline: 'cylinder', label: 'say "hi"' });
    expect(declared("'type': queue, alias: 'It''s, here'")).toEqual({ id: 'A', outline: 'queue', label: "It's, here" });
    expect(() => dataOf('sequenceDiagram\nparticipant A@{ database }')).toThrow('Mermaid, line 2: cannot read "database" as participant metadata');
  });

  it('reads a declaration as its id, then its metadata, then an as label, so a quoted value may hold " as " or a brace', () => {
    const declared = (rest: string) => dataOf(`sequenceDiagram\nparticipant ${rest}`).participants[0];
    expect(declared('A@{ "type": "database", "alias": "Storage as a Service" }')).toEqual({ id: 'A', outline: 'cylinder', label: 'Storage as a Service' });
    expect(declared('A@{ "type": "queue", "alias": "a } b" }')).toEqual({ id: 'A', outline: 'queue', label: 'a } b' });
    expect(declared('A@{ "type": "queue", "alias": "Jobs" } as Work as usual')).toEqual({ id: 'A', outline: 'queue', label: 'Work as usual' });
    expect(declared('A as B as C')).toEqual({ id: 'A', label: 'B as C' });
    expect(() => dataOf('sequenceDiagram\nparticipant A@{ "type": "queue" junk')).toThrow('Mermaid, line 2: the metadata of "A" is never closed with }');
  });

  it('reads a message from a participant named for a statement word, which takes its own separator', () => {
    for (const word of ['title', 'link', 'links', 'properties', 'details', 'accTitle', 'accDescr']) {
      for (const declared of ['', `participant ${word} as Service\n`]) {
        const { steps } = dataOf(`sequenceDiagram\n${declared}${word}->>API: Update`);
        expect(steps.map((s) => s.kind === 'message' && [s.from, s.to, s.text])).toEqual([[word, 'API', 'Update']]);
      }
    }
    expect(pageOf('sequenceDiagram\ntitle ->>API\nA->>B: x').name).toBe('->>API');
    expect(pageOf('sequenceDiagram\ntitle: Pay\nA->>B: x').name).toBe('Pay');
  });

  it('splits a message at the leftmost arrow that leaves no < or > in either end, so a hyphenated id keeps its x', () => {
    const ends = (text: string) => {
      const m = dataOf(`sequenceDiagram\n${text}`).steps[0] as SeqMessage;
      return [m.from, m.to, m.head, m.both ?? false];
    };
    expect(ends('api-xray->>DB: Query')).toEqual(['api-xray', 'DB', 'arrow', false]);
    expect(ends('api-x->>B')).toEqual(['api-x', 'B', 'arrow', false]);
    expect(ends('A->B-xray')).toEqual(['A', 'B-xray', 'none', false]);
    expect(ends('A-xB')).toEqual(['A', 'B', 'cross', false]);
    expect(ends('api-x<<->>B')).toEqual(['api-x', 'B', 'arrow', true]);
    expect(ends('A<<-->>B-x: y')).toEqual(['A', 'B-x', 'arrow', true]);
    expect(() => dataOf('sequenceDiagram\nA->>B>C')).toThrow('is not a sequence diagram statement');
  });
});
