import { describe, expect, it } from 'vitest';
import type { Rect } from '@weasel-js/geom';
import { sequenceLayout, type SequenceLayout } from './layout';
import type { SeqMessage, SeqStep, SequenceData } from './types';

const IDS = ['a', 'b', 'c', 'd'];

/** Repeatable numbers in [0, 1). */
function rng(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function randomSequence(seed: number): SequenceData {
  const next = rng(seed);
  const pick = <T,>(of: readonly T[]): T => of[Math.floor(next() * of.length)]!;
  let n = 0;
  const step = (nest: boolean): SeqStep => {
    const id = `s${n++}`;
    const kind = next();
    if (nest && kind < 0.08) return { kind: 'fragment', id, type: 'loop', sections: [{ id: '0', steps: [step(false), step(false)] }] };
    if (kind < 0.2) return { kind: pick(['activate', 'activate', 'deactivate']), participant: pick(IDS) };
    if (kind < 0.35) return { kind: 'note', id, over: [pick(IDS)], side: pick(['left', 'right']), text: 'n'.repeat(next() * 30) };
    const flags: Pick<SeqMessage, 'activate' | 'deactivate'> = next() < 0.6 ? { activate: pick(['from', 'to']) } : next() < 0.3 ? { deactivate: pick(['from', 'to']) } : {};
    // The last sender is one layout skips, which must not put the later steps' spans out of place.
    return { kind: 'message', id, from: pick([...IDS, ...IDS, 'typo']), to: pick(IDS), text: 'w'.repeat(next() * 30), line: 'solid', head: 'arrow', ...flags };
  };
  return {
    participants: IDS.map((id) => ({ id })), steps: Array.from({ length: 40 }, () => step(true)),
    ...(seed % 2 === 0 ? { autonumber: pick([1, 1e12, 1e20]) } : {}),
  };
}

const EPS = 1e-6;
const meets = (a: Rect, b: Rect) => a.x < b.x + b.width - EPS && b.x < a.x + a.width - EPS && a.y < b.y + b.height - EPS && b.y < a.y + a.height - EPS;

/** What stands on `id`'s lifeline: its line, taken over the whole height, and its bars. */
const standing = (l: SequenceLayout, id: string): Rect[] => [
  { x: l.columns.find((c) => c.id === id)!.x, y: 0, width: 2 * EPS, height: l.height },
  ...l.activations.filter((a) => a.participant === id).map((a) => a.box),
];

/** Every way `data`'s drawing crosses itself, named; none when each line runs the way its message does and what stands beside a lifeline clears it. */
function crossings(data: SequenceData): string[] {
  const l = sequenceLayout(data, { font: { fontFamily: 'sans-serif', fontSize: 32 } });
  const out: string[] = [];
  const clear = (what: string, r: Rect, ids: readonly string[]) => {
    for (const id of ids) if (standing(l, id).some((s) => meets(r, s))) out.push(`${what} on ${id}`);
  };
  const byId = new Map<string, SeqStep>();
  const read = (steps: readonly SeqStep[]) => {
    for (const s of steps) {
      if ('id' in s) byId.set(s.id, s);
      if (s.kind === 'fragment') s.sections.forEach((sec) => read(sec.steps));
    }
  };
  read(data.steps);
  for (const m of l.messages) {
    const s = byId.get(m.id) as SeqMessage;
    if (s.from !== s.to) {
      if (Math.sign(m.x2 - m.x1) !== Math.sign(IDS.indexOf(s.to) - IDS.indexOf(s.from))) out.push(`${m.id} reversed`);
      if (m.text) clear(`${m.id} text`, m.text, [s.from, s.to]);
    }
    if (m.number) clear(`${m.id} number`, m.number.box, IDS.filter((id) => id !== s.from));
  }
  for (const n of l.notes) clear(`${n.id} note`, n.box, IDS);
  return out;
}

const call = (id: string, over: Partial<SeqMessage> = {}): SeqMessage =>
  ({ kind: 'message', id, from: 'a', to: 'b', line: 'solid', head: 'arrow', activate: 'from', ...over });
const calls = (count: number) => Array.from({ length: count }, (_, i) => call(`c${i}`));

describe('spacing around activations', () => {
  it('keeps every line running its message\'s way, and labels, badges, and side notes clear of lifelines and bars', () => {
    for (let seed = 1; seed <= 150; seed++) expect(crossings(randomSequence(seed)), `seed ${seed}`).toEqual([]);
  });

  it('runs a call rightward however many activations nest at its sender', () => {
    const l = sequenceLayout({ participants: [{ id: 'a' }, { id: 'b' }], steps: calls(24) });
    for (const m of l.messages) expect(m.x2).toBeGreaterThan(m.x1);
  });

  it('starts a note on the right past the innermost of four nested bars', () => {
    const l = sequenceLayout({
      participants: [{ id: 'a' }, { id: 'b' }],
      steps: [...calls(4), { kind: 'note', id: 'n', over: ['a'], side: 'right', text: 'x' }],
    });
    expect(l.notes[0]!.box.x).toBeGreaterThan(Math.max(...l.activations.map((a) => a.box.x + a.box.width)));
  });
});
