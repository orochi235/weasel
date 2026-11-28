/** Mermaid as a {@link DiagramFormat}: one format, each diagram kind read and written by its own codec. */
import { FLOWCHART_NOTATION } from '@weasel-js/diagram';
import type { DiagramDocument, DiagramFormat, DocumentPage, ExportResult, ImportResult, PageKind, WriteOptions } from '../document';
import { writtenPage } from '../document';
import { lineError } from '../lineError';
import { readArchitecture } from './architecture/read';
import { writeArchitecture } from './architecture/write';
import { readBlockDiagram } from './block/read';
import { writeBlockDiagram } from './block/write';
import { C4_HEADERS } from './c4/parse';
import { C4_NOTATIONS, readC4 } from './c4/read';
import { writeC4 } from './c4/write';
import { readClassDiagram } from './class/read';
import { writeClassDiagram } from './class/write';
import { MERMAID_KINDS, headerWord } from './common/header';
import { readErDiagram } from './er/read';
import { writeErDiagram } from './er/write';
import { readFlowchart } from './flowchart/read';
import { readKanban } from './kanban/read';
import { writeKanban } from './kanban/write';
import { writeFlowchart } from './flowchart/write';
import { readMindmap } from './mindmap/read';
import { writeMindmap } from './mindmap/write';
import { readMermaidSequence } from './sequence/read';
import { writeMermaidSequence } from './sequence/write';
import { readRequirementDiagram } from './requirement/read';
import { writeRequirementDiagram } from './requirement/write';
import { readStateDiagram } from './state/read';
import { writeStateDiagram } from './state/write';
import { readMermaidXychart } from './xychart/read';
import { writeMermaidXychart } from './xychart/write';
import type { PlotKind } from '@weasel-js/plot';
import { readMermaidGantt } from './gantt/read';
import { writeMermaidGantt } from './gantt/write';
import { readMermaidGitGraph } from './gitgraph/read';
import { writeMermaidGitGraph } from './gitgraph/write';
import { readMermaidJourney } from './journey/read';
import { writeMermaidJourney } from './journey/write';
import { readMermaidPacket } from './packet/read';
import { writeMermaidPacket } from './packet/write';
import { readMermaidPie } from './pie/read';
import { writeMermaidPie } from './pie/write';
import { readMermaidQuadrant } from './quadrant/read';
import { writeMermaidQuadrant } from './quadrant/write';
import { readMermaidRadar } from './radar/read';
import { writeMermaidRadar } from './radar/write';
import { readMermaidSankey } from './sankey/read';
import { writeMermaidSankey } from './sankey/write';
import { readMermaidTimeline } from './timeline/read';
import { writeMermaidTimeline } from './timeline/write';

/** A Mermaid diagram kind this format reads and writes. */
interface MermaidKind {
  /** Its header word, as an error names it. */
  name: string;
  /** What its header's first word matches. */
  header: RegExp;
  /** The kind of page it reads into and writes from. */
  page: PageKind;
  /** For a graph kind, the `notation` it reads into and writes from. The flowchart has none: it writes every graph no kind claims. */
  notation?: string;
  /** For a plot kind, the kind of chart it reads into and writes from. */
  plot?: PlotKind;
  read(text: string): ImportResult;
  write(doc: DiagramDocument, opts?: WriteOptions): ExportResult;
}

const FLOWCHART: MermaidKind = { name: 'flowchart', header: /^(?:flowchart|graph|flowchart-elk)$/, page: 'graph', read: readFlowchart, write: writeFlowchart };

/** Every kind read, by header. */
const KINDS: readonly MermaidKind[] = [
  FLOWCHART,
  { name: 'classDiagram', header: /^classDiagram(?:-v2)?$/, page: 'graph', notation: 'class', read: readClassDiagram, write: writeClassDiagram },
  { name: 'stateDiagram', header: /^stateDiagram(?:-v2)?$/, page: 'graph', notation: 'state', read: readStateDiagram, write: writeStateDiagram },
  { name: 'erDiagram', header: /^erDiagram$/, page: 'graph', notation: 'er', read: readErDiagram, write: writeErDiagram },
  { name: 'mindmap', header: /^mindmap$/, page: 'graph', notation: 'mindmap', read: readMindmap, write: writeMindmap },
  { name: 'requirementDiagram', header: /^requirementDiagram$/, page: 'graph', notation: 'requirement', read: readRequirementDiagram, write: writeRequirementDiagram },
  {
    name: 'sequenceDiagram', header: /^sequenceDiagram$/, page: 'sequence', read: readMermaidSequence,
    write: (doc, opts) => writeMermaidSequence(pageOfKind(doc, opts, 'sequence')),
  },
  { name: 'xychart', header: /^xychart(?:-beta)?$/, page: 'plot', plot: 'xychart', read: readMermaidXychart, write: (doc, opts) => writeMermaidXychart(pageOfKind(doc, opts, 'plot')) },
  { name: 'gantt', header: /^gantt$/, page: 'plot', plot: 'gantt', read: readMermaidGantt, write: (doc, opts) => writeMermaidGantt(pageOfKind(doc, opts, 'plot')) },
  { name: 'timeline', header: /^timeline$/, page: 'plot', plot: 'timeline', read: readMermaidTimeline, write: (doc, opts) => writeMermaidTimeline(pageOfKind(doc, opts, 'plot')) },
  { name: 'pie', header: /^pie$/, page: 'plot', plot: 'pie', read: readMermaidPie, write: (doc, opts) => writeMermaidPie(pageOfKind(doc, opts, 'plot')) },
  { name: 'quadrantChart', header: /^quadrantChart$/, page: 'plot', plot: 'quadrant', read: readMermaidQuadrant, write: (doc, opts) => writeMermaidQuadrant(pageOfKind(doc, opts, 'plot')) },
  { name: 'journey', header: /^journey$/, page: 'plot', plot: 'journey', read: readMermaidJourney, write: (doc, opts) => writeMermaidJourney(pageOfKind(doc, opts, 'plot')) },
  { name: 'gitGraph', header: /^gitGraph:?$/, page: 'plot', plot: 'gitgraph', read: readMermaidGitGraph, write: (doc, opts) => writeMermaidGitGraph(pageOfKind(doc, opts, 'plot')) },
  { name: 'sankey-beta', header: /^sankey(?:-beta)?$/, page: 'plot', plot: 'sankey', read: readMermaidSankey, write: (doc, opts) => writeMermaidSankey(pageOfKind(doc, opts, 'plot')) },
  { name: 'packet-beta', header: /^packet(?:-beta)?$/, page: 'plot', plot: 'packet', read: readMermaidPacket, write: (doc, opts) => writeMermaidPacket(pageOfKind(doc, opts, 'plot')) },
  { name: 'radar-beta', header: /^radar(?:-beta)?$/, page: 'plot', plot: 'radar', read: readMermaidRadar, write: (doc, opts) => writeMermaidRadar(pageOfKind(doc, opts, 'plot')) },
  { name: 'block-beta', header: /^block(?:-beta)?$/, page: 'graph', notation: 'block', read: readBlockDiagram, write: writeBlockDiagram },
  { name: 'architecture-beta', header: /^architecture(?:-beta)?$/, page: 'graph', notation: 'architecture', read: readArchitecture, write: writeArchitecture },
  ...C4_HEADERS.map((h): MermaidKind => ({ name: h, header: new RegExp(`^${h}$`), page: 'graph', notation: C4_NOTATIONS[h], read: readC4, write: writeC4 })),
  { name: 'kanban', header: /^kanban$/, page: 'graph', notation: 'kanban', read: readKanban, write: writeKanban },
];

/** The page `opts` names, which must be of `kind`. */
function pageOfKind<K extends PageKind>(doc: DiagramDocument, opts: WriteOptions | undefined, kind: K): Extract<DocumentPage, { kind: K }> {
  const page = writtenPage(doc, opts);
  if (page?.kind !== kind) throw new Error(`Mermaid writes this diagram from a ${kind} page only`);
  return page as Extract<DocumentPage, { kind: K }>;
}

const FLOWCHART_HEADER = /^(?:flowchart|graph|flowchart-elk)(?:\s+(?:[Tt][BbDd]|[Bb][Tt]|[Ll][Rr]|[Rr][Ll]|[<>^v]))?\s*(?:;|$)/;

/** Whether the first line after a flowchart header, past blank and comment lines, opens with `{`: no flowchart does,
 *  and a DOT graph whose brace sits on its own line does. */
function bracedBody(text: string, line: number): boolean {
  const next = text.replace(/\r\n?/g, '\n').split('\n').slice(line).map((l) => l.trim())
    .find((l) => l !== '' && !/^(?:%%|\/\/|#)/.test(l));
  return next?.startsWith('{') ?? false;
}

/** The kind `text` is, or a flowchart, whose reader then says what is wrong with it. Throws on a kind not read. */
function kindOf(text: string): MermaidKind {
  const header = headerWord(text);
  if (header === null) return FLOWCHART;
  const known = KINDS.find((k) => k.header.test(header.word));
  if (known !== undefined) return known;
  if (MERMAID_KINDS.test(header.word)) {
    throw lineError('Mermaid', header.line, `${header.word} diagrams are not read; only ${KINDS.map((k) => k.name).join(', ')} are`);
  }
  return FLOWCHART;
}

/** Writes the page `opts.page` names, else the first, in the kind its page kind and `notation` say. */
function writeMermaid(doc: DiagramDocument, opts?: WriteOptions): ExportResult {
  const page = writtenPage(doc, opts);
  if (page === null) return FLOWCHART.write(doc, opts);
  const notation = page.kind === 'graph' && page.notation !== FLOWCHART_NOTATION ? page.notation : undefined;
  const plot = page.kind === 'plot' ? page.data.kind : undefined;
  const kind = KINDS.find((k) => k.page === page.kind && k.notation === notation && k.plot === plot);
  if (kind !== undefined) return kind.write(doc, opts);
  const written = FLOWCHART.write(doc, opts);
  return notation === undefined ? written
    : { ...written, warnings: [`Mermaid has no ${notation} diagram; the page was written as a flowchart.`, ...written.warnings] };
}

/** Mermaid diagrams, one page per file, laid out on import. Any Mermaid diagram is recognized, so reading a kind not read says which it is. */
export const DIAGRAM_MERMAID: DiagramFormat = {
  id: 'mermaid',
  name: 'Mermaid',
  extensions: ['.mmd', '.mermaid'],
  detect: (text) => {
    const header = headerWord(text);
    return header !== null && ((FLOWCHART_HEADER.test(header.text) && !bracedBody(text, header.line)) || KINDS.some((k) => k !== FLOWCHART && k.header.test(header.word))
      || MERMAID_KINDS.test(header.word));
  },
  read: (text) => kindOf(text).read(text),
  write: writeMermaid,
  onePage: true,
  kinds: ['graph', 'sequence', 'plot'],
};
