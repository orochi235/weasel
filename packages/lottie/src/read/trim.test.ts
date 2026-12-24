import { describe, expect, it } from 'vitest';
import type { ClipKey } from '@weasel-js/animator';
import { clamp } from '@weasel-js/geom';
import { playLottie } from '../play.fixture';

const still = <T>(k: T) => ({ a: 0, k });
const EASE_OUT = { o: { x: [0], y: [0.9] }, i: { x: [0.1], y: [1] } };
const EASE_IN = { o: { x: [0.9], y: [0] }, i: { x: [1], y: [0.1] } };
const LINEAR = { o: { x: [0], y: [0] }, i: { x: [1], y: [1] } };
const HOLD = { h: 1 };
/** Keys at `[frame, value, how it leaves]`. */
const keyed = (...keys: [number, number, object?][]) => ({ a: 1, k: keys.map(([t, v, how]) => ({ t, s: [v], ...how })) });
const line = (x: number, length: number, extra: object = {}) =>
  ({ ty: 'sh', ks: still({ c: false, v: [[x, 0], [x + length, 0]], i: [[0, 0], [0, 0]], o: [[0, 0], [0, 0]] }), ...extra });
const STROKE = { ty: 'st', nm: 'ink', c: still([1, 0, 0, 1]), o: still(100), w: still(2) };
const group = (nm: string, ...it: object[]) => ({ ty: 'gr', nm, it: [...it, { ty: 'tr' }] });
const play = (...shapes: object[]) => playLottie({ fr: 100, ip: 0, op: 100, w: 100, h: 100, layers: [{ ty: 4, ind: 1, nm: 'l', ip: 0, op: 100, ks: {}, shapes }] });
const trimmed = (trim: object) => play(line(0, 50), { ty: 'tm', s: still(0), e: still(100), o: still(0), m: 1, ...trim }, STROKE);
type Played = ReturnType<typeof play>;

/** The span leaf `id` draws at `frame`, held to its path; null for none. */
function spanAt(played: Played, frame: number, id = 'l/ink'): [number, number] | null {
  played.at(frame * 10);
  const node = played.idOf(id);
  const own = (played.scene.get(node)!.data as { stroke: { trim?: { start: number; end: number } } }).stroke.trim;
  const { start, end } = { start: 0, end: 1, ...own, ...played.trims.resolve(node) };
  const [a, b] = [clamp(start, 0, 1), clamp(end, 0, 1)];
  return a < b ? [a, b] : null;
}
const near = (a: number, b: number) => [expect.closeTo(a, 3), expect.closeTo(b, 3)];
const keysOf = (played: Played, target: string): ClipKey[] | undefined =>
  played.imported.clip.tracks.flatMap((t) => (t.kind === 'sampled' && t.target === target ? [t.keys] : []))[0];

describe('a trim read from Lottie', () => {
  it('draws between edges that cross inside a span though they do not at its keys', () => {
    const played = trimmed({ s: keyed([0, 0, EASE_OUT], [100, 80]), e: keyed([0, 20, EASE_IN], [100, 100]) });
    const [lo, hi] = spanAt(played, 50)!;
    expect(lo).toBeLessThan(0.4);
    expect(hi).toBeGreaterThan(0.7);
    expect(played.warnings).toEqual([]);
  });

  it('jumps where a held edge passes the other, or lands on it and passes it later', () => {
    const played = trimmed({ s: keyed([0, 0, HOLD], [30, 80]), e: still(50) });
    expect(spanAt(played, 29.9)).toEqual(near(0, 0.5));
    expect(spanAt(played, 30)).toEqual(near(0.5, 0.8));
    const onto = trimmed({ s: keyed([0, 0, HOLD], [30, 50, HOLD], [60, 80]), e: still(50) });
    expect([15, 45, 60].map((f) => spanAt(onto, f))).toEqual([near(0, 0.5), null, near(0.5, 0.8)]);
  });

  it('takes a whole turn of offset as none, and turns a span back inside its path where it can', () => {
    const at = (s: number, e: number, o: number) => {
      const played = trimmed({ s: still(s), e: still(e), o: still(o) });
      expect(played.warnings).toEqual([]);
      return spanAt(played, 0);
    };
    expect(at(25, 75, 360)).toEqual(near(0.25, 0.75));
    expect(at(60, 80, 180)).toEqual(near(0.1, 0.3));
    expect(at(60, 80, -180)).toEqual(near(0.1, 0.3));
    expect(at(0, 100, 180)).toEqual([0, 1]);
    expect(trimmed({ s: still(25), e: still(75), o: still(180) }).warnings.join()).toMatch(/wraps past the end/);
  });

  it('keeps an edge\'s own easing where the edges stay apart', () => {
    const played = trimmed({ e: keyed([0, 0, EASE_IN], [100, 50]), o: still(90) });
    expect(keysOf(played, 'l/ink.trim.end')).toEqual([{ t: 0, value: 0.25 }, { t: 1000, value: 0.75, easing: { bezier: [0.9, 0, 1, 0.1] } }]);
  });

  it('draws the span lottie-web does at every frame, whatever its keys, easings, holds and offset', () => {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const pick = <T>(of: readonly T[]): T => of[Math.floor(random() * of.length)];
    const edge = () => keyed(...[0, 25, 50, 100].filter((t) => t === 0 || random() < 0.7)
      .map((t): [number, number, object] => [t, pick([-20, 0, 0, 20, 50, 80, 100, 100, 120]), pick([EASE_IN, EASE_OUT, LINEAR, HOLD])]));
    let checked = 0;
    for (let n = 0; n < 60; n++) {
      const [s, e, o] = [edge(), edge(), pick([0, 90, 180, 360, -45, 500])];
      const played = trimmed({ s, e, o: still(o) });
      // The edges alone, over a trim that cannot swap or turn them.
      const alone = (p: object) => trimmed({ s: still(0), e: p });
      const [sOnly, eOnly] = [alone(s), alone(e)];
      for (let f = 1; f < 100; f += 3) {
        // At a key's own instant the edges may meet the path's ends for no longer than that.
        if (f % 25 === 0) continue;
        const at = (p: Played) => clamp(spanAt(p, f)?.[1] ?? 0, 0, 1);
        const turn = (((o % 360) + 360) % 360) / 360;
        const [a, b] = [at(sOnly), at(eOnly)].sort((x, y) => x - y);
        // A steep easing is followed by 24 straight samples a span. An empty span, or one that wraps and is cut off with a warning, has no one span to match.
        if (b - a < 0.02 || (a + turn < 1 && b + turn > 1 && b - a < 1 - 1e-6)) continue;
        const back = a + turn >= 0.9999 ? 1 : 0;
        const want = b - a >= 1 - 1e-6 ? [0, 1] : [a + turn - back, b + turn - back];
        const got = spanAt(played, f);
        const message = JSON.stringify({ s, e, o, f, want, got });
        expect(got, message).not.toBeNull();
        expect(Math.abs(got![0] - want[0]) + Math.abs(got![1] - want[1]), message).toBeLessThan(0.05);
        checked++;
      }
      for (const p of [played, sOnly, eOnly]) p.dispose();
    }
    expect(checked).toBeGreaterThan(500);
  });
});

describe('a trim that lays its shapes end to end', () => {
  const both = (trim: object, first: object = line(0, 50), second: object = line(50, 50)) =>
    play(group('one', first), group('two', second), { ty: 'tm', s: still(0), e: still(50), o: still(0), m: 2, ...trim }, STROKE);
  // The stroke's first leaf is in the last group listed, which the walk reaches first.
  const [ONE, TWO] = ['l/ink@l/one', 'l/ink'];

  it('spends its span on the first shape listed before the next, across groups', () => {
    const played = both({});
    expect([spanAt(played, 0, ONE), spanAt(played, 0, TWO)]).toEqual([[0, 1], null]);
    expect(played.warnings).toEqual([]);
  });

  it('carries its keys and their easing to each group\'s share', () => {
    const played = both({ e: keyed([0, 0, LINEAR], [100, 100]) });
    expect([25, 75].map((f) => [spanAt(played, f, ONE), spanAt(played, f, TWO)])).toEqual([[near(0, 0.5), null], [[0, 1], near(0, 0.5)]]);
    expect(keysOf(both({ e: keyed([0, 0, EASE_IN], [100, 100]) }), `${ONE}.trim.end`)?.[1].easing).toEqual({ bezier: [0.9, 0, 1, 0.1] });
  });

  it('lays shapes around one another group draws in their places', () => {
    const played = play(line(0, 25), group('mid', line(25, 50)), line(75, 25), { ty: 'tm', s: still(0), e: keyed([0, 0, LINEAR], [100, 100]), o: still(0), m: 2 }, STROKE);
    const outer = 'l/ink';
    const mid = 'l/ink@l/mid';
    const ids = played.drafts.some((d) => d.source === mid) ? [outer, mid] : [`${outer}@l`, outer];
    expect([10, 50, 90].map((f) => ids.map((id) => spanAt(played, f, id)))).toEqual([
      [near(0, 0.2), null], [near(0, 0.5), near(0, 0.5)], [near(0, 0.8), [0, 1]],
    ]);
  });

  it('cuts one path of several shapes from the first listed', () => {
    const played = play(line(0, 50), line(50, 50), { ty: 'tm', s: still(0), e: still(50), o: still(0), m: 2 }, STROKE);
    const node = played.imported.nodes[0];
    const leaf = node.kind === 'group' ? node.children[0] : node;
    expect(leaf.kind === 'path' && leaf.path.kind === 'polygon' && [...leaf.path.coords].slice(0, 2)).toEqual([0, 0]);
  });

  it('says so where a group\'s share changes as a shape does', () => {
    const v = (x: number) => [{ c: false, v: [[0, 0], [x, 0]], i: [[0, 0], [0, 0]], o: [[0, 0], [0, 0]] }];
    const grows = { ty: 'sh', ks: { a: 1, k: [{ t: 0, s: v(10), o: { x: 0, y: 0 }, i: { x: 1, y: 1 } }, { t: 50, s: v(50) }] } };
    expect(both({}, grows).warnings).toEqual([expect.stringMatching(/its share by their lengths at first/)]);
  });
});
