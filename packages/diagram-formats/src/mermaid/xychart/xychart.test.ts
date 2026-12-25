import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { xyValueDomain, type XyChartData } from '@weasel-js/plot';
import type { PlotPage } from '../../document';
import { DIAGRAM_MERMAID } from '../format';
import { readMermaidXychart } from './read';
import { writeMermaidXychart } from './write';

const fixture = (name: string) => readFileSync(join(__dirname, '..', '..', '__fixtures__', 'mermaid', 'xychart', name), 'utf8');
const plotOf = (text: string) => readMermaidXychart(text).document.pages[0] as PlotPage;

describe('reading a Mermaid xychart', () => {
  it('reads its title, axes and series onto one plot page', () => {
    const { document, warnings } = readMermaidXychart(fixture('sales.mmd'));
    const page = document.pages[0] as PlotPage;
    expect(page).toMatchObject({ kind: 'plot', id: 'page-1', name: 'Sales Revenue', width: 800, height: 500 });
    expect(page.data).toEqual({
      kind: 'xychart',
      title: 'Sales Revenue',
      x: { kind: 'band', title: 'Month', categories: ['jan', 'feb', 'mar 1', 'apr'] },
      y: { title: 'Revenue (in $)', min: 4000, max: 11000 },
      series: [
        { kind: 'bar', values: [5000, 6000, 7500, 8200] },
        { kind: 'line', name: 'Trend', values: [5000, 6000, 7500, 8200] },
      ],
    });
    expect(warnings).toEqual(['Mermaid front matter other than the title was dropped.', 'The front matter title was dropped; the title statement names the chart.']);
  });

  it('reads a horizontal chart over a range, and the front matter title where there is no other', () => {
    expect(plotOf(fixture('range.mmd')).data).toEqual({
      kind: 'xychart', orientation: 'horizontal', x: { kind: 'range', min: 1, max: 10 }, y: { title: 'Score' },
      series: [{ kind: 'line', values: [1.5, -2, 30] }],
    });
    expect(plotOf('---\ntitle: Up top\n---\nxychart-beta\n  bar [1]').data.title).toBe('Up top');
  });

  it('warns on what it drops: directives and accessibility text, but not values past the last category, which are drawn', () => {
    const { document, warnings } = readMermaidXychart('%%{init: {}}%%\nxychart-beta\n  accTitle: A\n  accDescr {\n  long\n  }\n  x-axis [a]\n  bar [1, 2]');
    expect(warnings).toEqual([
      'Mermaid configuration directives were dropped.',
      'Mermaid accessible descriptions were dropped.',
    ]);
    expect(document.pages[0]!.name).toBe('A');
    expect((document.pages[0] as PlotPage).data).toMatchObject({ x: { categories: ['a'] }, series: [{ values: [1, 2] }] });
  });

  it('reads character references in bare text as in quoted text, after the list is split', () => {
    const data = plotOf('xychart-beta\n  title Revenue #38; Costs\n  x-axis Q#38;A [a#38;b, a#44;b, "c#44;d"]\n  line Net#38;Gross [1, 2, 3]').data as XyChartData;
    expect(data.title).toBe('Revenue & Costs');
    expect(data.x).toEqual({ kind: 'band', title: 'Q&A', categories: ['a&b', 'a,b', 'c,d'] });
    expect(data.series[0]!.name).toBe('Net&Gross');
  });

  it('names the chart by its front matter title where its title statement is blank, as it names the page', () => {
    const page = plotOf('---\ntitle: Sales\n---\nxychart-beta\n  title ""\n  bar [1]');
    expect(page.name).toBe('Sales');
    expect((page.data as XyChartData).title).toBe('Sales');
    expect(writeMermaidXychart(page).text).toContain('  title "Sales"\n');
    expect((plotOf('---\ntitle: Sales\n---\nxychart-beta\n  bar [1]').data as XyChartData).title).toBe('Sales');
  });

  it('reads accessible titles and descriptions as every line-oriented Mermaid kind does', () => {
    for (const acc of ['accTitle : Sales', 'accTitle:Sales']) expect(plotOf(`xychart-beta\n  ${acc}\n  bar [1]`).name).toBe('Sales');
    const titled = readMermaidXychart('xychart-beta\n  title "Chart"\n  accTitle: Sales\n  bar [1]');
    expect(titled.document.pages[0]!.name).toBe('Chart');
    expect(titled.warnings).toEqual(['Mermaid accessible titles were dropped; the page is named by the title.']);
    expect(() => readMermaidXychart('xychart-beta\n%%{init: {}\n  bar [1, 2]')).toThrow(/line 2: a directive opened here is never closed/);
    expect(() => readMermaidXychart('xychart-beta\n  accDescr {\n  long\n  bar [1, 2]')).toThrow(/line 2: an accDescr block is never closed/);
  });

  it('reads an axis or series title written as one bare word', () => {
    expect(plotOf('xychart-beta\n  x-axis Months [jan, feb]\n  y-axis Revenue 4000 --> 11000\n  bar Sales [1, 2]').data).toMatchObject({
      x: { kind: 'band', title: 'Months', categories: ['jan', 'feb'] }, y: { title: 'Revenue', min: 4000, max: 11000 },
      series: [{ kind: 'bar', name: 'Sales', values: [1, 2] }],
    });
    expect(plotOf('xychart-beta\n  x-axis 1 --> 10\n  y-axis Score').data).toMatchObject({ x: { kind: 'range', min: 1, max: 10 }, y: { title: 'Score' } });
  });

  it('reads a quoted front matter title as every Mermaid kind does', () => {
    expect(plotOf('---\ntitle: "A \\"b\\""\n---\nxychart-beta\nbar [1]').name).toBe('A "b"');
    expect(plotOf("---\ntitle: 'It''s'\n---\nxychart-beta\nbar [1]").name).toBe("It's");
    expect(plotOf('---\ntitle: "a\\q"\n---\nxychart-beta\nbar [1]').name).toBe('a\\q');
  });

  it('reads past a directive running over several lines', () => {
    const { document, warnings } = readMermaidXychart('%%{init: {\n  "theme": "dark"}}%%\nxychart-beta\n  bar [1, 2]');
    expect((document.pages[0] as PlotPage).data).toMatchObject({ series: [{ kind: 'bar', values: [1, 2] }] });
    expect(warnings).toEqual(['Mermaid configuration directives were dropped.']);
  });

  it('throws, naming the line, on what it cannot read', () => {
    expect(() => readMermaidXychart('xychart-beta\n  pie [1]')).toThrow('Mermaid, line 2: "pie" is not an xychart statement');
    expect(() => readMermaidXychart('xychart-beta\n\n  bar [1, x]')).toThrow('Mermaid, line 3: "x" is not a number');
    expect(() => readMermaidXychart('xychart-beta\n  x-axis [a, b')).toThrow(/line 2: a category list with no closing/);
    expect(() => readMermaidXychart('xychart-beta\n  x-axis [Jan, "February, March]\n  bar [1, 2, 3]')).toThrow('Mermaid, line 2: a quote in the list is never closed');
    expect(() => readMermaidXychart('xychart-beta\n  x-axis [Jan, "Feb]')).toThrow('Mermaid, line 2: a quote in the list is never closed');
    expect(() => readMermaidXychart('xychart-beta\n  y-axis [a]')).toThrow(/line 2: the y axis takes a range/);
    expect(() => readMermaidXychart('flowchart TD\n  A')).toThrow(/line 1: "flowchart TD" is not an xychart header/);
  });
});

describe('writing a Mermaid xychart', () => {
  it('reads back text holding Mermaid escapes as written', () => {
    const text = 'say #quot;hi#quot; "there" <b>#35; &amp; `x`';
    const page: PlotPage = { kind: 'plot', id: 'page-1', width: 800, height: 400, data: {
      kind: 'xychart', title: text,
      x: { kind: 'band', title: text, categories: [text, 'b'] }, y: { title: text },
      series: [{ kind: 'bar', name: text, values: [1, 2] }],
    } };
    expect(plotOf(writeMermaidXychart(page).text).data).toEqual(page.data);
  });

  it('round-trips each fixture', () => {
    for (const name of ['sales.mmd', 'range.mmd']) {
      const page = plotOf(fixture(name));
      const { text, warnings } = writeMermaidXychart(page);
      expect(warnings).toEqual([]);
      expect(plotOf(text).data).toEqual(page.data);
    }
  });

  it('writes plainly, quoting what needs it', () => {
    const page = plotOf(fixture('sales.mmd'));
    expect(writeMermaidXychart(page).text).toBe([
      'xychart-beta',
      '  title "Sales Revenue"',
      '  x-axis "Month" [jan, feb, "mar 1", apr]',
      '  y-axis "Revenue (in $)" 4000 --> 11000',
      '  bar [5000, 6000, 7500, 8200]',
      '  line "Trend" [5000, 6000, 7500, 8200]',
      '',
    ].join('\n'));
    const quoted = { ...page, data: { ...page.data, title: 'Say "hi"' } };
    expect(plotOf(writeMermaidXychart(quoted).text).data.title).toBe('Say "hi"');
  });

  it('warns on what Mermaid cannot hold', () => {
    const page: PlotPage = { kind: 'plot', id: 'p', width: 10, height: 10, data: { kind: 'xychart', y: { min: 0 }, series: [{ kind: 'bar', values: [Number.NaN] }] } };
    const { text, warnings } = writeMermaidXychart(page);
    expect(text).toBe('xychart-beta\n  y-axis 0 --> 1\n  bar [0]\n');
    expect(warnings).toEqual([
      'Mermaid holds both ends of the y axis or neither; the automatic end was written as the value it is drawn at.',
      'Mermaid holds no missing values; they were written as 0.',
    ]);
  });

  it('writes a y axis with one end set as the range it is drawn with, so it reads back drawn the same', () => {
    for (const y of [{ min: 50 }, { max: 50 }, { min: -20 }]) {
      const data: XyChartData = { kind: 'xychart', y, series: [{ kind: 'bar', values: [80, 100, 120] }] };
      const back = plotOf(writeMermaidXychart({ kind: 'plot', id: 'p', width: 10, height: 10, data }).text).data as XyChartData;
      expect(xyValueDomain(back)).toEqual(xyValueDomain(data));
    }
  });

  it('drops an axis range with an end that is not a number, with a warning, so the chart reads back', () => {
    const data = { kind: 'xychart' as const, x: { kind: 'range' as const, title: 'T', min: Number.NaN, max: 10 }, y: { min: 0, max: Number.POSITIVE_INFINITY }, series: [] };
    const { text, warnings } = writeMermaidXychart({ kind: 'plot', id: 'p', width: 10, height: 10, data });
    expect(() => readMermaidXychart(text)).not.toThrow();
    expect(warnings).toContain('Mermaid axis ranges run between two numbers; ranges with an end that is not one were dropped.');
  });
});

describe('the Mermaid format', () => {
  it('reads an xychart by its header and writes a plot page as one', async () => {
    const { document } = await DIAGRAM_MERMAID.read!(fixture('sales.mmd'));
    expect(document.pages[0]!.kind).toBe('plot');
    expect(DIAGRAM_MERMAID.detect(fixture('range.mmd'))).toBe(true);
    expect(DIAGRAM_MERMAID.write!(document).text.startsWith('xychart-beta\n')).toBe(true);
    expect(DIAGRAM_MERMAID.kinds).toContain('plot');
  });
});

describe('naming an xychart by its title statement', () => {
  it('warns that the front matter title it replaces was dropped', () => {
    const { document, warnings } = readMermaidXychart('---\ntitle: Revenue\n---\nxychart-beta\n  title "Sales"\n  bar [1, 2]\n');
    expect(document.pages[0]!.name).toBe('Sales');
    expect(warnings).toEqual(['The front matter title was dropped; the title statement names the chart.']);
  });
});
