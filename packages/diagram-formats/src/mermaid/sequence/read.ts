/**
 * `readMermaidSequence` — a Mermaid `sequenceDiagram` as a one-page document
 * holding a sequence page. Its title is the page's name.
 */
import { sequenceLayout, type NodeStyle, type SeqBox, type SeqFragment, type SeqParticipant, type SeqStep, type SequenceData } from '@weasel-js/diagram';
import type { ImportResult, SequencePage } from '../../document';
import { lineError } from '../../lineError';
import { readPageName } from '../common/lines';
import { mermaidColor } from '../common/styles';
import { PAGE_MARGIN } from '../../pageLayout';
import { FRAGMENTS, parseSequence, type SeqStmt } from './parse';
import { CLEAR, TRANSPARENT, TYPE_OUTLINES, clearSpelling, leadingColor, plainText } from './syntax';
import { getOwn, Warnings } from '@weasel-js/registry';

type Draft = Omit<SeqFragment, 'sections'> & { sections: { id: string; label?: string; steps: SeqStep[] }[] };
type Open = { kind: 'fragment'; frag: Draft; line: number } | { kind: 'box'; box: SeqBox & { members: string[] }; line: number };

/** A box's or a rect's color, and the box's label after it. A bare word is a color only where it names one; a color
 *  written as a function or in hex that a diagram cannot draw is dropped, with a warning. Of the two spellings of a clear
 *  color ({@link CLEAR}), a box's `transparent` and a rect's `rgba(0, 0, 0, 0)` are no fill, and the other a transparent one. */
function colorAndLabel(rest: string, warnings: Warnings, of: 'box' | 'rect'): { color?: string; label?: string } {
  const color = leadingColor(rest);
  const label = (color !== undefined ? rest.slice(color.length) : rest).trim();
  const clear = color === undefined ? undefined : clearSpelling(color);
  const none = clear === (of === 'box' ? TRANSPARENT : CLEAR);
  const drawn = color === undefined || none ? undefined : clear !== undefined ? TRANSPARENT : mermaidColor(color, warnings);
  return { ...(drawn !== undefined ? { color: drawn } : {}), ...(label !== '' ? { label: plainText(label) } : {}) };
}

class SequenceReader {
  readonly warnings = new Warnings();
  readonly participants = new Map<string, SeqParticipant>();
  readonly root: SeqStep[] = [];
  readonly boxes: SeqBox[] = [];
  readonly open: Open[] = [];
  readonly counts = { m: 0, n: 0, f: 0, b: 0 };
  autonumber: number | undefined;
  title: string | undefined;
  accTitle: string | undefined;

  id(prefix: keyof SequenceReader['counts']): string {
    return `${prefix}${++this.counts[prefix]}`;
  }

  /** The list a step goes in: the innermost open fragment's last section, else the top level. */
  get list(): SeqStep[] {
    for (let i = this.open.length - 1; i >= 0; i--) {
      const o = this.open[i]!;
      if (o.kind === 'fragment') return o.frag.sections.at(-1)!.steps;
    }
    return this.root;
  }

  /** `id`, declared now if it was not: Mermaid draws a participant a message first names. */
  named(id: string): string {
    if (!this.participants.has(id)) this.participants.set(id, { id });
    return id;
  }

  declare(s: Extract<SeqStmt, { kind: 'participant' }>): void {
    if (!Object.hasOwn(TYPE_OUTLINES, s.type)) this.warnings.list('Participant types Mermaid has but this reader draws as a box', s.type);
    const outline = getOwn(TYPE_OUTLINES, s.type);
    const label = s.label === undefined ? undefined : plainText(s.label);
    const had = this.participants.get(s.id);
    this.participants.set(s.id, {
      ...had, id: s.id, ...(outline !== undefined ? { outline } : {}), ...(label !== undefined && label !== s.id ? { label } : {}),
    });
    const box = this.open.at(-1);
    if (box?.kind === 'box' && !box.box.members.includes(s.id)) box.box.members.push(s.id);
    if (s.create) this.list.push({ kind: 'create', participant: s.id });
  }

  stmt(s: SeqStmt): void {
    switch (s.kind) {
      case 'participant': return this.declare(s);
      case 'message': return this.message(s);
      case 'note': {
        const side = s.place === 'over' ? undefined : s.place === 'left of' ? 'left' as const : 'right' as const;
        const [first, ...more] = s.over.map((id) => this.named(id));
        if (first === undefined) throw lineError('Mermaid', s.line, 'this note names no participant');
        const id = this.id('n');
        const text = plainText(s.text);
        if (side === undefined) this.list.push({ kind: 'note', id, over: [first, ...more], text });
        else if (more.length > 0) throw lineError('Mermaid', s.line, `a note ${s.place} stands beside one participant, not ${more.length + 1}`);
        else this.list.push({ kind: 'note', id, over: [first], side, text });
        return;
      }
      case 'activate': case 'deactivate': case 'destroy':
        this.list.push({ kind: s.kind, participant: this.named(s.participant) });
        return;
      case 'fragment': {
        const frag: Draft = { kind: 'fragment', id: this.id('f'), type: s.word, sections: [{ id: '0', ...(s.label ? { label: plainText(s.label) } : {}), steps: [] }] };
        this.list.push(frag);
        this.open.push({ kind: 'fragment', frag, line: s.line });
        return;
      }
      case 'rect': {
        // A rect holds nothing but its color, so a word that names none is one a diagram cannot draw.
        const { color } = leadingColor(s.color) === undefined ? { color: mermaidColor(s.color || undefined, this.warnings) } : colorAndLabel(s.color, this.warnings, 'rect');
        const frag: Draft = { kind: 'fragment', id: this.id('f'), type: 'region', sections: [{ id: '0', steps: [] }], ...(color ? { colors: { fill: color } } : {}) };
        this.list.push(frag);
        this.open.push({ kind: 'fragment', frag, line: s.line });
        return;
      }
      case 'section': return this.section(s);
      case 'box': {
        if (this.open.length > 0) throw lineError('Mermaid', s.line, 'a box must be at the top level');
        const { color, label } = colorAndLabel(s.rest, this.warnings, 'box');
        const box = { id: this.id('b'), members: [] as string[], ...(label ? { label } : {}), ...(color ? { colors: { fill: color } as Partial<NodeStyle> } : {}) };
        this.boxes.push(box);
        this.open.push({ kind: 'box', box, line: s.line });
        return;
      }
      case 'end':
        if (this.open.pop() === undefined) throw lineError('Mermaid', s.line, '"end" closes nothing');
        return;
      case 'autonumber': return this.numbering(s.args, s.line);
      case 'title': this.title = plainText(s.text); return;
      case 'accTitle': this.accTitle = s.text; return;
      case 'dropped': this.warnings.add(s.what);
    }
  }

  message(s: Extract<SeqStmt, { kind: 'message' }>): void {
    const { arrow } = s;
    this.list.push({
      kind: 'message', id: this.id('m'), from: this.named(s.from), to: this.named(s.to), line: arrow.line, head: arrow.head,
      ...(arrow.both ? { both: true } : {}), ...(arrow.async ? { async: true } : {}),
      ...(s.text.trim() !== '' ? { text: plainText(s.text) } : {}),
      ...(s.mark === '+' ? { activate: 'to' as const } : s.mark === '-' ? { deactivate: 'from' as const } : {}),
    });
  }

  section(s: Extract<SeqStmt, { kind: 'section' }>): void {
    const top = this.open.at(-1);
    if (top?.kind !== 'fragment' || FRAGMENTS[top.frag.type as keyof typeof FRAGMENTS] !== s.word) {
      throw lineError('Mermaid', s.line, `"${s.word}" is not inside ${s.word === 'else' ? 'an alt' : s.word === 'and' ? 'a par' : 'a critical'}`);
    }
    top.frag.sections.push({ id: String(top.frag.sections.length), ...(s.label ? { label: plainText(s.label) } : {}), steps: [] });
  }

  numbering(args: readonly string[], line: number): void {
    const off = args[0]?.toLowerCase() === 'off';
    if (this.counts.m > 0 && !(off && this.autonumber === undefined)) {
      this.warnings.add('Messages are numbered all or none; numbering that started, stopped, or restarted partway was applied to them all.');
    }
    if (off) {
      this.autonumber = undefined;
      return;
    }
    const [start = 1, step = 1] = args.map(Number);
    if (!Number.isFinite(start) || !Number.isFinite(step)) throw lineError('Mermaid', line, `"autonumber ${args.join(' ')}" is not a start and a step`);
    if (step !== 1) this.warnings.add('Autonumber steps other than 1 were dropped; messages count up by one.');
    this.autonumber = start;
  }
}

/** Reads a Mermaid sequence diagram. Throws, naming the line, on text that is not one. */
export function readMermaidSequence(text: string): ImportResult {
  const r = new SequenceReader();
  const parsed = parseSequence(text, r.warnings);
  for (const s of parsed.stmts) r.stmt(s);
  const unclosed = r.open.at(-1);
  if (unclosed !== undefined) throw lineError('Mermaid', unclosed.line, `this ${unclosed.kind === 'box' ? 'box' : unclosed.frag.type} is never closed with "end"`);
  const data: SequenceData = {
    participants: [...r.participants.values()], steps: r.root,
    ...(r.boxes.length > 0 ? { boxes: r.boxes } : {}), ...(r.autonumber !== undefined ? { autonumber: r.autonumber } : {}),
  };
  const title = readPageName({ ...(parsed.title !== undefined ? { title: parsed.title } : {}), ...(r.accTitle !== undefined ? { accTitle: r.accTitle } : {}), directives: 0 }, r.warnings, r.title);
  const size = sequenceLayout(data);
  const page: SequencePage = {
    kind: 'sequence', id: 'page-1', ...(title !== undefined ? { name: title } : {}),
    width: size.width + PAGE_MARGIN * 2, height: size.height + PAGE_MARGIN * 2, data,
  };
  return { document: { pages: [page] }, warnings: r.warnings.all() };
}
