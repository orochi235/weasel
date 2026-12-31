import { describe, it, expect, vi } from 'vitest';
import type { View, Point } from '@weasel-js/geom';
import type { SnapBegin, SnapMods } from 'interactions/actions/depTypes/snapDep';
import { createSnapOutcomeStore } from './outcomeStore';
import { createSession2d, DEFAULT_SNAP_PX } from './session2d';
import { resizeProbes, resizeSubject } from './resizeBox';
import type { DebugSink } from '@weasel-js/routing';
import type { SnapMark, SnapProbeAt, SnapSource } from './types';

const FREE: SnapMods = { suspend: false, constrain: false };
const SHIFT: SnapMods = { suspend: false, constrain: true };
const STEP = 10;

/** Lines every `STEP` on both axes through each pointer probe's cell. */
const grid: SnapSource = {
  id: 'grid', tier: 'fallback', reachPx: Infinity, roles: ['pointer'],
  *collect(q) {
    for (const p of q.probes) {
      const x = Math.round(p.at.x / STEP) * STEP;
      const y = Math.round(p.at.y / STEP) * STEP;
      yield { probe: p.id, locus: { at: { x, y: 0 }, dirs: [{ x: 0, y: 1 }] } };
      yield { probe: p.id, locus: { at: { x: 0, y }, dirs: [{ x: 1, y: 0 }] } };
    }
  },
};

const TARGET = { x: 53, y: 47 };
const MARK: SnapMark = { kind: 'point', at: TARGET, glyph: 'anchor' };
const pointSource: SnapSource = {
  id: 'point', roles: ['pointer'],
  *collect(q) {
    for (const p of q.probes) yield { probe: p.id, locus: { at: TARGET, dirs: [] }, mark: MARK };
  },
};

function session(opts: {
  req?: Partial<SnapBegin>; sources?: readonly SnapSource[]; probes?: readonly SnapProbeAt[]; view?: View; resize?: ReturnType<typeof resizeSubject>;
} = {}) {
  const store = createSnapOutcomeStore();
  const req: SnapBegin = { gesture: 'point', press: { x: 0, y: 0 }, ...opts.req };
  const s = createSession2d({
    req,
    sources: opts.sources ?? [grid, pointSource],
    probes: opts.probes ?? [{ id: 'pointer', at: req.press, role: 'pointer' }],
    view: () => opts.view ?? { x: 0, y: 0, scale: { x: 1, y: 1 } },
    reachPx: DEFAULT_SNAP_PX,
    ...(opts.resize ? { resize: opts.resize } : {}),
    store,
  });
  return { s, store };
}

const near = (a: Point, b: Point) => {
  expect(a.x).toBeCloseTo(b.x, 9);
  expect(a.y).toBeCloseTo(b.y, 9);
};

describe('createSession2d', () => {
  it('reaches 8px by default', () => {
    expect(DEFAULT_SNAP_PX).toBe(8);
  });

  it('lands on the point source in reach, and on the grid otherwise', () => {
    const { s, store } = session();
    const hit = s.at({ x: 51, y: 49 }, FREE);
    near(hit.point, TARGET);
    expect(hit.held).toBe(true);
    expect(hit.marks).toEqual([MARK]);
    expect(store.get()).toEqual([MARK]);

    const miss = s.at({ x: 71, y: 72 }, FREE);
    near(miss.point, { x: 70, y: 70 });
    expect(miss.held).toBe(true);
    expect(miss.marks).toEqual([]);
    expect(store.get()).toEqual([]);
  });

  it('measures reach on screen, through the view', () => {
    // 3 world units at scale 4 is 12px, past the 8px reach.
    const { s } = session({ view: { x: 0, y: 0, scale: { x: 4, y: 4 } } });
    near(s.at({ x: 50, y: 47 }, FREE).point, { x: 50, y: 50 });
  });

  it('returns the raw point projected into H, with no marks, while suspended', () => {
    const { s, store } = session({ req: { constrain: 'axis' } });
    s.at({ x: 51, y: 49 }, FREE);
    const out = s.at({ x: 51, y: 49 }, { suspend: true, constrain: true });
    near(out.point, { x: 50, y: 50 });
    expect(out).toMatchObject({ held: false, marks: [] });
    expect(store.get()).toEqual([]);
  });

  it('draws a function mark where the probe landed', () => {
    const lineTo: SnapSource = {
      id: 'line', roles: ['pointer'],
      *collect(q) {
        for (const p of q.probes) {
          yield {
            probe: p.id, locus: { at: TARGET, dirs: [] },
            mark: (d: Point) => ({ kind: 'line', from: { x: d.x, y: d.y }, to: TARGET }),
          };
        }
      },
    };
    const out = session({ sources: [lineTo] }).s.at({ x: 51, y: 49 }, FREE);
    expect(out.marks).toHaveLength(1);
    const mark = out.marks[0] as Extract<SnapMark, { kind: 'line' }>;
    // The probe starts at the press (0, 0), so it lands at the delta: the target, not (51, 49).
    near(mark.from, TARGET);
  });

  it('announces a snap taking hold and letting go, a grid line with no mark included', () => {
    const { s, store } = session({ sources: [grid] });
    const heard: boolean[] = [];
    store.subscribe(() => heard.push(store.held()));
    s.at({ x: 51, y: 49 }, FREE);
    expect(store.held()).toBe(true);
    s.at({ x: 52, y: 48 }, FREE);
    s.at({ x: 52, y: 48 }, { suspend: true, constrain: false });
    s.at({ x: 51, y: 49 }, FREE);
    s.end();
    expect(heard).toEqual([true, false, true, false]);
  });

  it('clears the store on end', () => {
    const { s, store } = session();
    s.at({ x: 51, y: 49 }, FREE);
    expect(store.get()).toHaveLength(1);
    s.end();
    expect(store.get()).toEqual([]);
  });

  it('offers each source only the probes of its roles', () => {
    const seen: string[][] = [];
    const boxOnly: SnapSource = {
      id: 'box', roles: ['box'],
      collect(q) { seen.push(q.probes.map((p) => p.id)); return [{ probe: 'pointer', locus: { at: TARGET, dirs: [] } }]; },
    };
    const probes: SnapProbeAt[] = [
      { id: 'pointer', at: { x: 0, y: 0 }, role: 'pointer' },
      { id: 'box.min', at: { x: 0, y: 0 }, role: 'box' },
    ];
    const { s } = session({ req: { gesture: 'move' }, sources: [boxOnly], probes });
    const out = s.at({ x: 51, y: 49 }, FREE);
    expect(seen).toEqual([['box.min']]);
    // It answered for a probe it was not offered, which is dropped.
    expect(out.held).toBe(false);
    near(out.point, { x: 51, y: 49 });

    const pointOnly = vi.fn(() => []);
    session({ sources: [{ id: 'p', roles: ['box'], collect: pointOnly }] }).s.at({ x: 1, y: 1 }, FREE);
    expect(pointOnly).not.toHaveBeenCalled();
  });

  it('hands sources the probes where the unsnapped gesture puts them', () => {
    const at: Point[] = [];
    const spy: SnapSource = { id: 's', roles: ['pointer'], collect(q) { at.push(q.probes[0].at); return []; } };
    session({ req: { press: { x: 5, y: 5 } }, sources: [spy] }).s.at({ x: 12, y: 9 }, FREE);
    expect(at).toEqual([{ x: 12, y: 9 }]);
  });

  it('looks for targets around where a Shift move is held to, not the raw pointer', () => {
    const target = { x: 102, y: 0 };
    // Offers its target only within reach of the probe, as boxSnapSource does.
    const within: SnapSource = {
      id: 'within', roles: ['pointer'],
      *collect(q) {
        for (const p of q.probes) {
          if (q.inReach(p, target)) {
            yield { probe: p.id, locus: { at: target, dirs: [] } };
          }
        }
      },
    };
    const out = session({ req: { constrain: 'axis' }, sources: [within] }).s.at({ x: 100, y: 15 }, { suspend: false, constrain: true });
    expect(out.held).toBe(true);
    near(out.point, target);
  });

  it('leaves rotate to sources that name it', () => {
    const collect = vi.fn(() => []);
    session({ req: { gesture: 'rotate' }, sources: [{ id: 's', roles: ['pointer'], collect }] }).s.at({ x: 1, y: 1 }, FREE);
    expect(collect).not.toHaveBeenCalled();
  });

  it('passes an angle through unchanged until angle snapping lands', () => {
    expect(session().s.angle(0.3, FREE)).toEqual({ theta: 0.3, marks: [] });
  });

  it("breaks a tie by a source's yield order, not by noise in the gap", () => {
    const first = { x: 50 + 2e-12, y: 50 };
    const twice: SnapSource = {
      id: 'twice', roles: ['pointer'],
      *collect(q) {
        for (const p of q.probes) {
          yield { probe: p.id, locus: { at: first, dirs: [] } };
          yield { probe: p.id, locus: { at: { x: 50 - 1e-12, y: 50 }, dirs: [] } };
        }
      },
    };
    expect(session({ sources: [twice] }).s.at({ x: 50, y: 50 }, FREE).point).toEqual(first);
  });

  it('offers no point target on the origin', () => {
    const atOrigin: SnapSource = {
      id: 'origin', roles: ['pointer'],
      *collect(q) { for (const p of q.probes) yield { probe: p.id, locus: { at: { x: 0, y: 0 }, dirs: [] } }; },
    };
    const { s } = session({ req: { origin: { x: 0, y: 0 } }, sources: [atOrigin] });
    expect(s.at({ x: 2, y: 1 }, FREE)).toMatchObject({ point: { x: 2, y: 1 }, held: false });
  });

  it("tells a source the gesture's subject, and nothing for a gesture with none", () => {
    const seen: (readonly string[] | undefined)[] = [];
    const spy: SnapSource = { id: 'spy', roles: ['pointer'], *collect(q) { seen.push(q.ids); } };
    session({ req: { ids: ['a', 'b'] }, sources: [spy] }).s.at({ x: 1, y: 1 }, FREE);
    session({ sources: [spy] }).s.at({ x: 1, y: 1 }, FREE);
    expect(seen).toEqual([['a', 'b'], undefined]);
  });

  it('resolves again without a member whose `holds` the result breaks', () => {
    // Held, the point target would win; it says it does not hold at TARGET, so the grid takes the pointer.
    const fickle: SnapSource = {
      id: 'fickle', roles: ['pointer'],
      *collect(q) { for (const p of q.probes) yield { probe: p.id, locus: { at: TARGET, dirs: [] }, holds: () => false }; },
    };
    expect(session({ sources: [grid, fickle] }).s.at({ x: 52, y: 46 }, FREE).point).toEqual({ x: 50, y: 50 });
    const steady: SnapSource = { ...fickle, *collect(q) { for (const p of q.probes) yield { probe: p.id, locus: { at: TARGET, dirs: [] }, holds: () => true }; } };
    expect(session({ sources: [grid, steady] }).s.at({ x: 52, y: 46 }, FREE).point).toEqual(TARGET);
  });

  it('drops one of two members that break only each other, the farther, and keeps the other', () => {
    // A line on each axis, each holding only while the move along the other stays short, as two axes' equal gaps do.
    const line = (id: string, at: Point, dir: Point, holds: (d: Point) => boolean): SnapSource => ({
      id, roles: ['pointer'],
      *collect(q) { for (const p of q.probes) yield { probe: p.id, locus: { at, dirs: [dir] }, holds }; },
    });
    const sources = [
      line('x', { x: 4, y: 0 }, { x: 0, y: 1 }, (d) => d.y < 3.5),
      line('y', { x: 0, y: 4 }, { x: 1, y: 0 }, (d) => d.x < 3.8),
    ];
    // Both together land at (4, 4), where neither holds. Alone, x moves the pointer 0.5 and y 1.
    near(session({ sources }).s.at({ x: 3.5, y: 3 }, FREE).point, { x: 4, y: 3 });
    // On a tie, the later offered is dropped.
    near(session({ sources }).s.at({ x: 3.4, y: 3.4 }, FREE).point, { x: 4, y: 3.4 });
  });

  it('lands a constrained point where it does with nothing to snap to while suspended, in a view that scales its axes apart', () => {
    const view: View = { x: 0, y: 0, scale: { x: 1, y: 4 } };
    for (const constrain of ['axis', { step: Math.PI / 6 }] as const) {
      const land = (suspend: boolean) => session({ req: { constrain }, sources: [], view }).s
        .at({ x: 30, y: 18 }, { suspend, constrain: true }).point;
      near(land(true), land(false));
    }
  });

  it('gathers around where the input holds the gesture on screen', () => {
    const view: View = { x: 0, y: 0, scale: { x: 1, y: 4 } };
    const asked: Point[] = [];
    const spy: SnapSource = { id: 'spy', roles: ['pointer'], collect(q) { asked.push(q.delta0); return []; } };
    const { s } = session({ req: { constrain: 'axis' }, sources: [spy], view });
    const landed = s.at({ x: 30, y: 18 }, { suspend: false, constrain: true }).point;
    near(asked[0]!, landed);
  });

  it('records debug candidates from where the input holds the probe, not from the raw pointer', () => {
    const seen: Point[] = [];
    const debug = {
      snapWriter: () => ({ enabled: () => true, end() {}, write: (records) => seen.push(...records.map(({ point }) => point)) }),
    } satisfies Pick<DebugSink, 'snapWriter'>;
    const guide: SnapSource = {
      id: 'guide', roles: ['pointer'],
      *collect(q) {
        for (const p of q.probes) yield { probe: p.id, locus: { at: { x: 102, y: 0 }, dirs: [{ x: 0, y: 1 }] } };
      },
    };
    const req: SnapBegin = { gesture: 'point', press: { x: 0, y: 0 }, constrain: 'axis' };
    const s = createSession2d({
      req, sources: [guide], probes: [{ id: 'pointer', at: req.press, role: 'pointer' }],
      view: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }), reachPx: DEFAULT_SNAP_PX, store: createSnapOutcomeStore(), debug,
    });
    const out = s.at({ x: 100, y: 30 }, { suspend: false, constrain: true });
    near(out.point, { x: 102, y: 0 });
    expect(seen).toHaveLength(1);
    near(seen[0]!, { x: 102, y: 0 });
  });

  it('places accepted debug dots at the screen-space landing', () => {
    const source: SnapSource = {
      id: 'diagonal', roles: ['pointer'],
      collect: () => [{ probe: 'pointer', locus: { at: { x: 0, y: 0 }, dirs: [{ x: 1, y: 1 }] } }],
    };
    const seen: Point[] = [];
    const debug = {
      snapWriter: () => ({ enabled: () => true, end() {}, write: (records) => seen.push(...records.map(({ point }) => point)) }),
    } satisfies Pick<DebugSink, 'snapWriter'>;
    const press = { x: 0, y: 0 };
    const s = createSession2d({
      req: { gesture: 'point', press }, sources: [source], probes: [{ id: 'pointer', at: press, role: 'pointer' }],
      view: () => ({ x: 0, y: 0, scale: { x: 4, y: 1 } }), reachPx: 8, store: createSnapOutcomeStore(), debug,
    });
    const out = s.at({ x: 2, y: 0 }, { suspend: false, constrain: false });
    expect(out.held).toBe(true);
    near(seen[0]!, out.point);
  });

  it('draws no mark for a met candidate whose holds the resolved move breaks, member or not', () => {
    const line = (id: string, at: Point, dir: Point, extra: object = {}): SnapSource => ({
      id, roles: ['pointer'],
      *collect(q) {
        for (const p of q.probes) yield { probe: p.id, locus: { at, dirs: [dir] }, ...extra };
      },
    });
    const gapMark: SnapMark = { kind: 'gap', from: { x: 0, y: 0 }, to: { x: 10, y: 0 }, value: 10 };
    const sources = [
      line('x', { x: 10, y: 0 }, { x: 0, y: 1 }),
      line('y', { x: 0, y: 10 }, { x: 1, y: 0 }),
      // An equal gap on x that holds only while the subject stays below y = 5.
      line('gap', { x: 10, y: 0 }, { x: 0, y: 1 }, { mark: gapMark, holds: (d: Point) => d.y < 5 }),
    ];
    const out = session({ sources }).s.at({ x: 11, y: 11 }, FREE);
    near(out.point, { x: 10, y: 10 });
    expect(out.marks).not.toContainEqual(gapMark);
    // Below y = 5 the gap holds, and its mark shows.
    expect(session({ sources }).s.at({ x: 11, y: 1 }, FREE).marks).toContainEqual(gapMark);
  });

  it('hands sources an edge resize\'s aspect-locked box only while Shift holds the lock', () => {
    const boxes: unknown[] = [];
    const spy: SnapSource = { id: 'spy', roles: ['box'], gestures: ['resize'], collect(q) { boxes.push(q.box); return []; } };
    const bounds = { x: 0, y: 0, width: 100, height: 40 };
    const handle = { x: 'min', y: 'free' } as const;
    const resize = resizeSubject({ bounds }, handle);
    const s = createSession2d({
      req: { gesture: 'resize', press: { x: 100, y: 20 }, handle, constrain: 'aspect', box: { bounds } },
      sources: [spy], probes: resizeProbes(resize), resize,
      view: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }), reachPx: DEFAULT_SNAP_PX, store: createSnapOutcomeStore(),
    });
    s.at({ x: 120, y: 20 }, FREE);
    s.at({ x: 120, y: 20 }, SHIFT);
    s.at({ x: 120, y: 20 }, FREE);
    expect(boxes).toEqual([
      { x: 0, y: 0, width: 120, height: 40 }, { x: 0, y: -4, width: 120, height: 48 }, { x: 0, y: 0, width: 120, height: 40 },
    ]);
  });
});


it('lets a zero-height corner resize gain height with Shift, including while suspended', () => {
  const press = { x: 100, y: 0 };
  const handle = { x: 'min', y: 'min' } as const;
  const resize = resizeSubject({ bounds: { x: 0, y: 0, width: 100, height: 0 } }, handle);
  const { s } = session({ req: { gesture: 'resize', press, handle, constrain: 'aspect' }, resize, sources: [] });
  for (const suspend of [false, true]) {
    expect(s.at({ x: 110, y: 15 }, { ...SHIFT, suspend }).point).toEqual({ x: 110, y: 15 });
  }
});

it('keeps both end probes on a zero-height edge resize with Shift', () => {
  const press = { x: 50, y: 0 };
  const handle = { x: 'free', y: 'min' } as const;
  const resize = resizeSubject({ bounds: { x: 0, y: 0, width: 100, height: 0 } }, handle);
  const collect = vi.fn<SnapSource['collect']>(() => []);
  const { s } = session({
    req: { gesture: 'resize', press, handle, constrain: 'aspect' }, resize, probes: resizeProbes(resize),
    sources: [{ id: 'ends', roles: ['box'], collect }],
  });
  s.at({ x: 50, y: 15 }, SHIFT);
  expect(collect.mock.calls[0]?.[0].probes.map(({ at }) => at)).toEqual([{ x: 0, y: 15 }, { x: 100, y: 15 }]);
});

it('keeps a solo snap that holds when a nearer combined offer fails alone', () => {
  const source: SnapSource = {
    id: 'pair', roles: ['pointer'],
    collect: () => [
      { probe: 'pointer', locus: { at: { x: 5, y: 0 }, dirs: [{ x: 0, y: 1 }] }, holds: ({ y }) => y === 0 },
      { probe: 'pointer', locus: { at: { x: 0, y: 2 }, dirs: [{ x: 1, y: 0 }] }, holds: () => false },
    ],
  };
  const { s } = session({ sources: [source] });
  expect(s.at({ x: 0, y: 0 }, FREE).point).toEqual({ x: 5, y: 0 });
});
