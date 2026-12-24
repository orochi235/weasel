import { describe, expect, it } from 'vitest';
import { bindClip, createTarget, sampleTrack, type Clip, type ClipSampledTrack, type ClipTimelineTrack, type ClipTrack, type SampledTrack } from '@weasel-js/animator';
import { boundsOfPath, nodeAsShown, worldPoseOf } from '@weasel-js/core';
import { pathFromD, poseFrameOf, transformPath, type Path } from '@weasel-js/geom';
import type { SvgGroupNode, SvgNode, SvgPathNode } from '@weasel-js/svg';
import { lerpPathData } from '@weasel-js/svg/internal';
import layers from './__fixtures__/layers.json';
import precomp from './__fixtures__/precomp.json';
import shapes from './__fixtures__/shapes.json';
import { playLottie } from './play.fixture';
import { readLottie } from './read';
import { writeLottie } from './write';

const sampled = (tracks: readonly ClipTrack[]): ClipSampledTrack[] =>
  tracks.flatMap((t) => (t.kind === 'sampled' ? [t] : t.kind === 'timeline' ? sampled(t.timeline.tracks) : []));
const trackFor = (clip: Clip, target: string) => sampled(clip.tracks).find((t) => t.target === target);
const timelines = (tracks: readonly ClipTrack[]): ClipTimelineTrack[] =>
  tracks.flatMap((t) => (t.kind === 'timeline' ? [t, ...timelines(t.timeline.tracks)] : []));
function leaves(nodes: readonly SvgNode[]): SvgPathNode[] {
  return nodes.flatMap((n) => (n.kind === 'group' ? leaves(n.children) : n.kind === 'path' ? [n] : []));
}
function find(nodes: readonly SvgNode[], id: string): SvgNode | undefined {
  for (const n of nodes) {
    if (n.id === id) return n;
    const inner = n.kind === 'group' ? find(n.children, id) : undefined;
    if (inner) return inner;
  }
  return undefined;
}

const still = <T>(k: T) => ({ a: 0, k });
const shapeLayer = (extra: Record<string, unknown>) => ({
  ty: 4, ind: 1, nm: 'l', ip: 0, op: 30, st: 0,
  ks: { a: still([0, 0]), p: still([0, 0]), s: still([100, 100]), r: still(0), o: still(100) },
  shapes: [{ ty: 'rc', p: still([10, 10]), s: still([20, 20]), r: still(0) }, { ty: 'fl', c: still([1, 0, 0, 1]), o: still(100), r: 1 }],
  ...extra,
});
const anim = (layerList: unknown[], extra: Record<string, unknown> = {}) => ({ fr: 30, ip: 0, op: 30, w: 100, h: 100, layers: layerList, ...extra });

describe('readLottie', () => {
  it('reads a looping clip over the animation\'s frames, the first layer drawn on top', () => {
    const read = readLottie(shapes);
    expect(read.clip).toMatchObject({ version: 1, loop: true, duration: 2000 });
    expect(read.nodes.map((n) => n.id)).toEqual(['box', 'ring']);
    expect(read.viewBox).toEqual({ x: 0, y: 0, width: 200, height: 200 });
    expect(read.warnings).toEqual([expect.stringMatching(/^"box" fades as a whole/)]);
  });

  it('eases into each key by the tangents of the key before it, and holds where it says to', () => {
    const read = readLottie(shapes);
    const p = trackFor(read.clip, 'box~p.transform.translate')!;
    expect(p.keys).toEqual([
      { t: 0, value: [60, 120] },
      { t: 1000, value: [110, 140], easing: { bezier: [0.33, 0, 0.67, 1] } },
      { t: (50 / 30) * 1000, value: [80, 150], easing: { steps: 1 } },
    ]);
  });

  it('holds a property from 0 at its first key, and reads straight tangents as no easing', () => {
    const o = trackFor(readLottie(shapes).clip, 'box.opacity')!;
    expect(o.keys[0]).toEqual({ t: 0, value: 1 });
    expect(o.keys[1]).toEqual({ t: (10 / 30) * 1000, value: 1 });
    expect(o.keys[2].easing).toBeUndefined();
  });

  it('splits a position given by axis, and a scale whose axes ease apart, into a group per axis', () => {
    const read = readLottie(layers);
    expect(trackFor(read.clip, 'blink~x.transform.translate')!.keys[1].value).toEqual([90, 0]);
    expect(trackFor(read.clip, 'blink~sx.transform.scale')!.keys[1]).toMatchObject({ value: [1, 1], easing: { bezier: [0.2, 0, 0.4, 1] } });
    expect(trackFor(read.clip, 'blink~sy.transform.scale')!.keys[1]).toMatchObject({ value: [1, 1.5], easing: { bezier: [0.8, 0, 0.6, 1] } });
    // A scale from 0 is laid down at 1, which the track moves away from.
    expect((find(read.nodes, 'blink~sx') as SvgGroupNode).transform).toEqual([1, 0, 0, 1, 0, 0]);
  });

  it('windows a layer to its in and out points, hiding it through <id>.display', () => {
    const [blink] = timelines(readLottie(layers).clip.tracks);
    expect(blink).toMatchObject({ at: 0, window: [500, 1500], shown: 'blink.display' });
    const played = playLottie(layers);
    const leaf = leaves([find(played.imported.nodes, 'blink')!])[0];
    const alpha = () => played.scene.overrides.read(played.idOf(leaf.id!))?.alpha ?? 1;
    played.at(300);
    expect(alpha()).toBe(0);
    played.at(1000);
    expect(alpha()).toBe(1);
  });

  it('lends a parent\'s moving transform to its child', () => {
    const read = readLottie(layers);
    expect(trackFor(read.clip, 'arm^pivot~r.transform.rotate')).toBeDefined();
    expect(read.animatedTransforms!['arm^pivot~r'].own).toEqual([1, 0, -0, 1, 0, 0]);
  });

  it('plays a precomposition from its layer\'s start time, and through its time remap', () => {
    const read = readLottie(precomp);
    const [remapped, , late] = timelines(read.clip.tracks);
    expect(remapped).toMatchObject({ at: 0, remap: { window: [0, 500], length: 2000, curve: { bezier: [0.33, 0, 0.67, 1] } } });
    expect(late).toMatchObject({ at: (20 / 30) * 1000 });
  });

  it('clips a precomposition to its layer\'s size, as lottie-web does', () => {
    const clips = (nodes: readonly SvgNode[]): unknown[] =>
      nodes.flatMap((n) => (n.kind === 'group' ? [...(n.clip ? [n.clip] : []), ...clips(n.children)] : []));
    expect(clips(readLottie(precomp).nodes)).toContainEqual({ kind: 'rect', x: 0, y: 0, width: 80, height: 80 });
    // A mask is drawn without, and the size still clips.
    const masked = { ty: 0, nm: 'pre', refId: 'inner', w: 80, h: 70, ip: 0, op: 30, hasMask: true, masksProperties: [{}] };
    expect(clips(readLottie(anim([masked], { assets: [{ id: 'inner', layers: [shapeLayer({})] }] })).nodes)).toEqual([{ kind: 'rect', x: 0, y: 0, width: 80, height: 70 }]);
  });

  it('trims from the lesser edge to the greater at every frame, as lottie-web does, where the edges are keyed', () => {
    const linear = (from: number, to: number) => ({ a: 1, k: [{ t: 0, s: [from], o: { x: [0], y: [0] }, i: { x: [1], y: [1] } }, { t: 30, s: [to] }] });
    const stroked = (trim: Record<string, unknown>) => anim([shapeLayer({
      shapes: [{ ty: 'rc', p: still([10, 10]), s: still([20, 20]), r: still(0) }, { ty: 'tm', s: still(0), e: still(100), o: still(0), m: 1, ...trim }, { ty: 'st', c: still([1, 0, 0, 1]), o: still(100), w: still(2) }],
    })]);
    const trimAt = (json: unknown, ms: number) => {
      const played = playLottie(json);
      played.at(ms);
      return { start: 0, end: 1, ...played.trims.resolve(played.idOf('l/st2')) };
    };
    // The start keyed down past an end held at 0.
    expect(trimAt(stroked({ s: linear(100, 0), e: still(0) }), 500)).toMatchObject({ start: 0, end: expect.closeTo(0.5, 3) });
    // Edges that cross halfway.
    expect(trimAt(stroked({ s: linear(0, 100), e: linear(100, 0) }), 750)).toMatchObject({ start: expect.closeTo(0.25, 3), end: expect.closeTo(0.75, 3) });
    expect(trimAt(stroked({ s: linear(0, 100), e: linear(100, 0) }), 250)).toMatchObject({ start: expect.closeTo(0.25, 3), end: expect.closeTo(0.75, 3) });
    // A held edge the other passes stays put until its next key.
    const held = { a: 1, k: [{ t: 0, s: [50], h: 1 }, { t: 30, s: [0] }] };
    expect(trimAt(stroked({ s: held, e: linear(0, 100) }), 250)).toMatchObject({ start: expect.closeTo(0.25, 3), end: expect.closeTo(0.5, 3) });
    expect(trimAt(stroked({ s: held, e: linear(0, 100) }), 900)).toMatchObject({ start: expect.closeTo(0.5, 3), end: expect.closeTo(0.9, 3) });
    // A moving edge the offset pushes past the end wraps, which is warned of as a still one is.
    expect(playLottie(stroked({ e: linear(0, 100), o: still(180) })).warnings.join('\n')).toMatch(/wraps past the end/);
  });

  it('trims each shape on its own where a trim gives no mode, as lottie-web does, and warns that the import trims them as one', () => {
    const rect = (x: number) => ({ ty: 'rc', p: still([x, 10]), s: still([20, 20]), r: still(0) });
    const trimmed = (m?: number) => readLottie(anim([shapeLayer({
      shapes: [rect(10), rect(50), { ty: 'tm', s: still(0), e: still(50), o: still(0), ...(m ? { m } : {}) }, { ty: 'st', c: still([1, 0, 0, 1]), o: still(100), w: still(2) }],
    })])).warnings.join('\n');
    expect(trimmed()).toMatch(/trims each of its shapes on its own/);
    expect(trimmed(1)).toMatch(/trims each of its shapes on its own/);
    expect(trimmed(2)).not.toMatch(/trims each of its shapes on its own/);
  });

  it('keeps a jump in a built shape\'s keys, each key eased by the key before it', () => {
    const ease = (x1: number, x2: number) => ({ o: { x: [x1], y: [0] }, i: { x: [x2], y: [1] } });
    const size = { a: 1, k: [
      { t: 0, s: [10, 10], ...ease(0.5, 0.5) }, { t: 10, s: [20, 20], h: 1 }, { t: 10, s: [40, 40], ...ease(0.25, 0.75) }, { t: 20, s: [60, 60] },
    ] };
    const read = readLottie(anim([shapeLayer({ shapes: [{ ty: 'rc', p: still([50, 50]), s: size, r: still(0) }, shapeLayer({}).shapes[1]] })]));
    const keys = trackFor(read.clip, 'l/fl1.d')!.keys;
    expect(keys.map((k) => k.t)).toEqual([0, (10 / 30) * 1000, (10 / 30) * 1000, (20 / 30) * 1000]);
    expect(keys[1].value).not.toEqual(keys[2].value);
    expect(keys.map((k) => k.easing)).toEqual([undefined, { bezier: [0.5, 0, 0.5, 1] }, { steps: 1 }, { bezier: [0.25, 0, 0.75, 1] }]);
  });

  it('grows a rounded rectangle in from no size with its own radius at every frame, every key with its corners\' eight vertices', () => {
    const warned: string[] = [];
    const size = { a: 1, k: [{ t: 0, s: [0, 0], o: { x: [0], y: [0] }, i: { x: [1], y: [1] } }, { t: 20, s: [100, 100] }] };
    const read = readLottie(anim([shapeLayer({ shapes: [{ ty: 'rc', p: still([50, 50]), s: size, r: still(10) }, shapeLayer({}).shapes[1]] })]), { onWarn: (m) => warned.push(m) });
    const { keys } = trackFor(read.clip, 'l/fl1.d')!;
    expect(keys.map((k) => (String(k.value).match(/C/g) ?? []).length)).toEqual(Array.from({ length: 21 }, () => 8));
    // Halfway, 50 px square with the radius of 10 it ends with.
    expect(keys[10].value).toMatch(/^M75 35 /);
    expect(warned.join('\n')).not.toMatch(/vertex counts/);
  });

  it('refuses JSON that is not an object, naming what it was given', () => {
    expect(() => readLottie('null')).toThrow('a Lottie animation is a JSON object, not null');
    expect(() => readLottie([])).toThrow('not an array');
  });

  it('binds a clip that has been through JSON where a layer gives no in point, no out point, or neither', () => {
    const windowOf = (span: { ip?: number; op?: number }) => {
      const inner = { ...shapeLayer({}), ip: undefined, op: undefined, ...span };
      const { clip } = readLottie(anim([{ ty: 0, nm: 'pre', refId: 'inner', ip: 0, op: 30 }], { assets: [{ id: 'inner', layers: [inner] }] }));
      const saved = JSON.parse(JSON.stringify(clip)) as Clip;
      expect(saved).toEqual(clip);
      expect(() => bindClip(saved, { target: () => createTarget<unknown>({ get: () => 0, set: () => {} }) })).not.toThrow();
      return timelines(saved.tracks)[0].window;
    };
    expect(windowOf({ op: 15 })).toEqual([0, 500]);
    expect(windowOf({ ip: 15 })).toEqual([500, null]);
    expect(windowOf({})).toEqual([0, null]);
    // The root's own in point stands for a missing one.
    const root = readLottie(anim([{ ...shapeLayer({}), ip: undefined, op: 20 }], { ip: 10 }));
    expect(timelines(root.clip.tracks).find((t) => t.shown)!.window).toEqual([(10 / 30) * 1000, (20 / 30) * 1000]);
  });

  it('plays a stretched precomposition at (t - st) / sr through all it is shown, before its start time and backward too', () => {
    type Pre = { st?: number; sr?: number; ip?: number; op?: number };
    const pre = (nm: string, refId: string, times: Pre) => ({ ty: 0, nm, refId, ip: 0, op: 60, ...times });
    const x = { a: 1, k: [{ t: 0, s: [0], o: { x: [0], y: [0] }, i: { x: [1], y: [1] } }, { t: 60, s: [60] }] };
    const child = { ...shapeLayer({ op: 40 }), ks: { ...shapeLayer({}).ks, p: { s: true, x, y: still(0) } } };
    /** Plays a child shown from inner frame 0 to 40, `x` its own frame, and checks it against `clockAt`. */
    const expectClock = (assets: unknown[], layer: unknown, clockAt: (frame: number) => number) => {
      const played = playLottie(anim([layer], { op: 60, assets: [{ id: 'inner', layers: [child] }, ...assets] }));
      const id = played.idOf(leaves(played.imported.nodes)[0].id!);
      played.at(0);
      for (let f = 0.5; f < 60; f += 3) {
        played.at((f / 30) * 1000);
        const inner = clockAt(f);
        const showing = inner >= 0 && inner < 40;
        expect(played.scene.overrides.read(id)?.alpha ?? 1, `shown at ${f}`).toBe(showing ? 1 : 0);
        if (showing) expect(worldPoseOf(played.scene, id)!.x, `x at ${f}`).toBeCloseTo(inner, 3);
      }
      played.dispose();
    };
    expectClock([], pre('late', 'inner', { st: 20, sr: 2 }), (f) => (f - 20) / 2);
    expectClock([], pre('back', 'inner', { st: 60, sr: -1 }), (f) => 60 - f);
    expectClock([], pre('early', 'inner', { st: -10, sr: 0.5, ip: 0 }), (f) => (f + 10) * 2);
    // Nested in another, hidden before that one's own clock reaches its in point.
    const mid = (f: number) => (f - 50) / -0.5;
    expectClock([{ id: 'mid', layers: [pre('in', 'inner', { st: 5, sr: 2, op: undefined })] }], pre('out', 'mid', { st: 50, sr: -0.5 }), (f) => (mid(f) < 0 ? NaN : (mid(f) - 5) / 2));
  });

  describe('a built shape whose parameters move apart', () => {
    const line = { o: { x: [0], y: [0] }, i: { x: [1], y: [1] } };
    const keyed = (...k: unknown[]) => ({ a: 1, k });
    const boxed = (item: Record<string, unknown>, more: unknown[] = []) =>
      readLottie(anim([shapeLayer({ shapes: [item, ...more, { ty: 'fl', nm: 'paint', c: still([1, 0, 0, 1]), o: still(100), r: 1 }] })]));
    /** The bounds of the outline shown at `frame`. */
    const boxAt = (read: ReturnType<typeof readLottie>, frame: number) => {
      const track = { kind: 'sampled', keys: trackFor(read.clip, 'l/paint.d')!.keys, interpolate: lerpPathData } as SampledTrack<string>;
      const b = boundsOfPath(pathFromD(sampleTrack(track, (frame / 30) * 1000)!));
      return [b.x, b.y, b.width, b.height].map((v) => Math.round(v * 100) / 100 + 0);
    };
    const held = keyed({ t: 0, s: [10, 10], h: 1 }, { t: 30, s: [50, 10] });

    it('keeps a held parameter still until its next key while another moves', () => {
      const grows = keyed({ t: 0, s: [10, 10], ...line }, { t: 15, s: [20, 20], ...line }, { t: 30, s: [30, 30] });
      const alone = boxed({ ty: 'rc', p: held, s: grows });
      expect(boxAt(alone, 29)[0] + boxAt(alone, 29)[2] / 2).toBeCloseTo(10, 1);
      expect(boxAt(alone, 30)).toEqual([35, -5, 30, 30]);
      // Straight moves need no key between their own, and nothing said.
      expect(trackFor(alone.clip, 'l/paint.d')!.keys).toHaveLength(4);
      expect(alone.warnings).toEqual([]);
      // Two shapes one paint joins, likewise.
      const joined = boxed({ ty: 'rc', p: held, s: still([10, 10]) }, [{ ty: 'el', p: still([0, 100]), s: grows }]);
      expect(boxAt(joined, 29)).toEqual([-14.67, 5, 29.67, 109.67]);
      expect(boxAt(joined, 30)).toEqual([-15, 5, 70, 110]);
    });

    it('eases each axis its own way, at another parameter\'s keys too', () => {
      const apart = keyed({ t: 0, s: [0, 0], o: { x: [0, 1], y: [0, 0] }, i: { x: [1, 1], y: [1, 1] } }, { t: 30, s: [60, 60] });
      const slow = keyed({ t: 0, s: [0], o: { x: [1], y: [0] }, i: { x: [1], y: [1] } }, { t: 30, s: [60] });
      const heightAt = (f: number) => sampleTrack({ kind: 'sampled', keys: trackFor(readLottie(anim([shapeLayer({ ks: { r: slow } })])).clip, 'l~r.transform.rotate')!.keys } as SampledTrack<number[]>, (f / 30) * 1000)![0];
      for (const p of [still([0, 0]), keyed({ t: 0, s: [0, 0], ...line }, { t: 15, s: [0, 0], ...line }, { t: 30, s: [0, 0] })]) {
        const read = boxed({ ty: 'el', p, s: apart });
        for (const f of [6, 15, 24]) {
          expect(boxAt(read, f)[2]).toBeCloseTo(f * 2, 1);
          expect(boxAt(read, f)[3]).toBeCloseTo(heightAt(f), 1);
        }
        expect(read.warnings).toEqual([expect.stringMatching(/keyed at every frame there, straight between frames/)]);
      }
      // An axis that holds still eases nothing.
      const wide = keyed({ t: 0, s: [0, 5], o: { x: [0, 1], y: [0, 0] }, i: { x: [1, 1], y: [1, 1] } }, { t: 30, s: [60, 5] });
      expect(trackFor(boxed({ ty: 'el', p: still([0, 0]), s: wide }).clip, 'l/paint.d')!.keys).toHaveLength(2);
    });
  });

  it('says a path jumps where a key is closed and the next open, and not where the first is held until the next', () => {
    const path = (c: boolean, n: number) => [{ c, v: [[0, 0], [20, 0], [20, 20], [0, 20]].slice(0, n), i: Array(n).fill([0, 0]), o: Array(n).fill([0, 0]) }];
    const warned = (h: number) => readLottie(anim([shapeLayer({
      shapes: [{ ty: 'sh', ks: { a: 1, k: [{ t: 0, s: path(true, 3), h }, { t: 30, s: path(false, 4) }] } }, shapeLayer({}).shapes[1]],
    })])).warnings;
    expect(warned(0)).toEqual([expect.stringMatching(/one is closed and another open, so it jumps/)]);
    expect(warned(1)).toEqual([]);
  });

  it('plays a time remap of many keys as each says: held, jumping, eased and straight', () => {
    const line = { o: { x: [0], y: [0] }, i: { x: [1], y: [1] } };
    const slow = { o: { x: [1], y: [0] }, i: { x: [1], y: [1] } };
    const x = { a: 1, k: [{ t: 0, s: [0], ...line }, { t: 60, s: [60] }] };
    const child = shapeLayer({ op: 90, ks: { ...shapeLayer({}).ks, p: { s: true, x, y: still(0) } } });
    /** The inner frame shown at each of `frames`. */
    const innerAt = (k: unknown[], frames: number[]) => {
      const played = playLottie(anim([{ ty: 0, nm: 'pre', refId: 'inner', ip: 0, op: 90, tm: { a: 1, k } }], { op: 90, assets: [{ id: 'inner', layers: [child] }] }));
      const id = played.idOf(leaves(played.imported.nodes)[0].id!);
      const seen = frames.map((f) => {
        played.at((f / 30) * 1000);
        return Math.round(worldPoseOf(played.scene, id)!.x * 100) / 100 + 0;
      });
      played.dispose();
      return { seen, warnings: played.warnings };
    };
    expect(innerAt([{ t: 0, s: [0], h: 1 }, { t: 30, s: [1], ...line }, { t: 60, s: [2] }], [1, 29, 31, 45, 70])).toEqual({ seen: [0, 0, 31, 45, 60], warnings: [] });
    expect(innerAt([{ t: 10, s: [0], h: 1 }, { t: 10, s: [1], ...line }, { t: 40, s: [2] }], [5, 11, 40])).toEqual({ seen: [0, 31, 60], warnings: [] });
    const eased = innerAt([{ t: 0, s: [0], ...slow }, { t: 30, s: [1], h: 1 }, { t: 60, s: [2] }], [15, 40, 61]);
    const alone = innerAt([{ t: 0, s: [0], ...slow }, { t: 30, s: [1] }], [15]);
    expect(eased.seen[0]).toBeCloseTo(alone.seen[0], 1);
    expect(eased.seen.slice(1)).toEqual([30, 60]);
    expect(eased.warnings).toEqual([expect.stringMatching(/keyed at every frame there/)]);
  });

  it('draws a path that starts empty from the key that draws it, hidden until then, before its first key too', () => {
    const none = [{ c: true, v: [], i: [], o: [] }];
    const flat = [[0, 0], [0, 0], [0, 0]];
    const triangle = [{ c: true, v: [[0, 0], [20, 0], [20, 20]], i: flat, o: flat }];
    const sh = { ty: 'sh', ks: { a: 1, k: [{ t: 0, s: none, h: 1 }, { t: 15, s: triangle }] } };
    const layer = shapeLayer({ ip: -20, shapes: [sh, shapeLayer({}).shapes[1]] });
    const alphaAt = (json: unknown, frames: number[]) => {
      const played = playLottie(json);
      const id = played.idOf(leaves(played.imported.nodes)[0].id!);
      const seen = frames.map((f) => {
        played.at((f / 30) * 1000);
        return played.scene.overrides.read(id)?.alpha ?? 1;
      });
      played.at(1000);
      const { x, y, width, height } = worldPoseOf(played.scene, id)!;
      expect({ x, y, width, height }).toEqual({ x: 0, y: 0, width: 20, height: 20 });
      played.dispose();
      return seen;
    };
    expect(alphaAt(anim([layer]), [0, 14, 16])).toEqual([0, 0, 1]);
    expect(alphaAt(anim([{ ty: 0, nm: 'pre', refId: 'inner', ip: 0, op: 60, st: 10 }], { op: 60, assets: [{ id: 'inner', layers: [{ ...layer, op: 60 }] }] }), [0, 5, 20, 26])).toEqual([0, 0, 0, 1]);
    // One that never draws is left out.
    expect(leaves(readLottie(anim([shapeLayer({ shapes: [{ ty: 'sh', ks: still(none[0]) }, shapeLayer({}).shapes[1]] })])).nodes)).toEqual([]);
  });

  it('holds a scale from 0 at 0 before its first key, where a precomposition\'s clock runs before 0', () => {
    const grows = { a: 1, k: [{ t: 0, s: [0, 0], o: { x: [0], y: [0] }, i: { x: [1], y: [1] } }, { t: 20, s: [100, 100] }] };
    const inner = shapeLayer({ ip: -20, ks: { ...shapeLayer({}).ks, s: grows } });
    const played = playLottie(anim([{ ty: 0, nm: 'pre', refId: 'inner', ip: 0, op: 60, st: 15 }], { op: 60, assets: [{ id: 'inner', layers: [inner] }] }));
    const id = played.idOf(leaves(played.imported.nodes)[0].id!);
    const scaleAt = (f: number) => {
      played.at((f / 30) * 1000);
      return worldPoseOf(played.scene, id)!.transform?.[0] ?? 1;
    };
    expect([0, 5, 25, 40].map(scaleAt)).toEqual([0, 0, expect.closeTo(0.5, 3), 1]);
    played.dispose();
  });

  it('records no moving transform for a group that draws nothing', () => {
    const turning = { a: 1, k: [{ t: 0, s: [0], o: { x: [0], y: [0] }, i: { x: [1], y: [1] } }, { t: 20, s: [90] }] };
    const empty = { ty: 'gr', nm: 'empty', it: [{ ty: 'rc', hd: true, p: still([0, 0]), s: still([10, 10]), r: still(0) }, shapeLayer({}).shapes[1], { ty: 'tr', r: turning }] };
    const read = readLottie(anim([shapeLayer({ shapes: [empty, ...shapeLayer({}).shapes] })]));
    expect(leaves(read.nodes)).toHaveLength(1);
    expect(read.animatedTransforms).toBeUndefined();
  });

  it('leaves out what a still scale of 0 hides, recording no transform its moving parts would lower against', () => {
    const turning = { a: 1, k: [{ t: 0, s: [0], o: { x: [0], y: [0] }, i: { x: [1], y: [1] } }, { t: 20, s: [90] }] };
    const group = { ty: 'gr', nm: 'turns', it: [...shapeLayer({}).shapes, { ty: 'tr', r: turning }] };
    const flat = { a: still([0, 0]), p: still([0, 0]), s: still([0, 0]), r: still(0), o: still(100) };
    const read = readLottie(anim([shapeLayer({ ks: flat, shapes: [group] })]));
    expect(leaves(read.nodes)).toEqual([]);
    expect(read.animatedTransforms).toBeUndefined();
  });

  it('moves the scene: a trim edge, a fill color and a rotation', () => {
    const played = playLottie(shapes);
    played.at(750);
    const ring = played.idOf('ring/circle/line');
    expect(played.trims.resolve(ring)?.end).toBeGreaterThan(0);
    expect(played.trims.resolve(ring)?.end).toBeLessThan(1);
    const paint = (nodeAsShown(played.scene.overrides, played.scene.get(played.idOf('box/rect/paint'))!).data as { fill: { paint: { color: string } } }).fill.paint;
    expect(paint.color).not.toBe('#ff3333');
  });

  it('morphs a path under an uneven scale where lottie-web draws it, its stroke widening in its own frame', () => {
    const line = (y: number) => [{ c: false, v: [[0, 0], [60, y]], i: [[0, 0], [0, 0]], o: [[0, 0], [0, 0]] }];
    const ease = { o: { x: [0], y: [0] }, i: { x: [1], y: [1] } };
    const played = playLottie(anim([shapeLayer({
      ks: { a: still([0, 0]), p: still([10, 5]), s: still([100, 300]), r: still(0), o: still(100) },
      shapes: [
        { ty: 'sh', ks: { a: 1, k: [{ t: 0, s: line(0), ...ease }, { t: 30, s: line(40) }] } },
        { ty: 'st', c: still([0, 0, 1, 1]), o: still(100), w: { a: 1, k: [{ t: 0, s: [2], ...ease }, { t: 30, s: [6] }] } },
      ],
    })]));
    try {
      const id = played.idOf(leaves(played.imported.nodes)[0].id!);
      played.at(500);
      const node = played.scene.get(id)!;
      // Halfway, the line runs to (60, 20) and the layer stretches it to (60, 60), from the layer's own origin.
      const shown = played.scene.overrides.read(id)!.path as Path;
      const drawn = transformPath(shown, poseFrameOf(node.pose) ?? [1, 0, 0, 1, 0, 0]);
      expect(Array.from(drawn.kind === 'polygon' ? drawn.coords : [])).toEqual([0, 0, 0, 0, 60, 60, 60, 60]);
      // The width is lottie's, which the layer's scale stretches as it draws it.
      expect((nodeAsShown(played.scene.overrides, node).data as { stroke: { width: number } }).stroke.width).toBeCloseTo(4, 6);
      expect(node.pose.transform).toEqual([1, 0, 0, 3]);
    } finally {
      played.dispose();
    }
  });

  it('shows a fade\'s last value after a seek past its last key', () => {
    const o = { a: 1, k: [{ t: 0, s: [0], o: { x: [0], y: [0] }, i: { x: [1], y: [1] } }, { t: 10, s: [100] }] };
    const played = playLottie(anim([shapeLayer({ ks: { a: still([0, 0]), p: still([0, 0]), s: still([100, 100]), r: still(0), o } })]));
    try {
      const id = played.idOf(leaves(played.imported.nodes)[0].id!);
      const opacity = () => (nodeAsShown(played.scene.overrides, played.scene.get(id)!).data as { fill: { paint: { opacity?: number } } }).fill.paint.opacity ?? 1;
      played.at(200);
      expect(opacity()).toBeCloseTo(0.6, 3);
      played.at(500);
      expect(opacity()).toBeCloseTo(1, 3);
      played.at(800);
      expect(opacity()).toBeCloseTo(1, 3);
    } finally {
      played.dispose();
    }
  });

  it('warns once each for an expression, an unsupported layer, a mask and a modifier, and still reads the rest', () => {
    const warned: string[] = [];
    const read = readLottie(anim([
      shapeLayer({ ks: { o: { a: 0, k: 100, x: 'wiggle(1, 2)' } } }),
      { ty: 5, ind: 2, nm: 'words', ip: 0, op: 30 },
      shapeLayer({ ind: 3, nm: 'masked', hasMask: true, masksProperties: [{}] }),
      shapeLayer({ ind: 4, nm: 'rep', shapes: [{ ty: 'rp' }, ...shapeLayer({}).shapes] }),
    ]), { onWarn: (m) => warned.push(m) });
    expect(warned).toHaveLength(4);
    expect(warned.join('\n')).toMatch(/expression[\s\S]*text layer[\s\S]*masks[\s\S]*repeats/);
    expect(leaves(read.nodes)).toHaveLength(3);
  });

  it('builds a rectangle from its top right corner downward, as lottie-web does, so a trim starts where it does', () => {
    const [leaf] = leaves(readLottie(anim([shapeLayer({})])).nodes);
    expect(leaf.path).toEqual(expect.objectContaining({ kind: 'polygon' }));
    expect(leaf.fill).toEqual({ kind: 'solid', color: '#ff0000', opacity: 1 });
  });
});

describe('readLottie reading what writeLottie wrote', () => {
  it('reads back an equivalent clip: the same keys, easings and paint', () => {
    const line: SvgNode = {
      kind: 'path', id: 'line', path: pathFromD('M0 0 L100 0'), fill: { kind: 'none' },
      stroke: { paint: { kind: 'solid', color: '#ff0000' }, width: 2 },
    };
    const clip: Clip = {
      version: 1, loop: true, duration: 1000, tracks: [
        { kind: 'sampled', target: 'line.opacity', keys: [{ t: 0, value: 0 }, { t: 500, value: 1, easing: { bezier: [0.4, 0, 0.2, 1] } }] },
        { kind: 'sampled', target: 'line.trim.end', keys: [{ t: 0, value: 0 }, { t: 1000, value: 1 }] },
      ],
    };
    const read = readLottie(writeLottie([line], clip, { fps: 60 }));
    expect(read.clip).toMatchObject({ loop: true, duration: 1000 });
    const [opacity, end] = sampled(clip.tracks);
    const sameAt = (a: ClipSampledTrack, b: ClipSampledTrack) => {
      const at = (x: ClipSampledTrack, t: number) => sampleTrack({ kind: 'sampled', keys: x.keys } as SampledTrack<number>, t) as number;
      for (let t = 0; t <= 1000; t += 50) expect(at(a, t)).toBeCloseTo(at(b, t), 3);
    };
    sameAt(trackFor(read.clip, 'line.opacity')!, opacity);
    expect(trackFor(read.clip, 'line.opacity')!.keys[1].easing).toEqual({ bezier: [0.4, 0, 0.2, 1] });
    sameAt(sampled(read.clip.tracks).find((t) => t.target?.endsWith('.trim.end'))!, end);
    const [leaf] = leaves(read.nodes);
    expect(leaf.stroke).toMatchObject({ paint: { kind: 'solid', color: '#ff0000' }, width: 2 });
  });
});

describe('readLottie on a position that travels a curve', () => {
  const linear = { o: { x: 0, y: 0 }, i: { x: 1, y: 1 } };
  /** Down along a quarter of a circle from (0, 0) to (50, 50), setting out to the right. */
  const arc = { a: 1, k: [{ t: 0, s: [0, 0], to: [27.6, 0], ti: [0, -27.6], ...linear }, { t: 30, s: [50, 50] }] };
  const moving = (ks: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
    anim([shapeLayer({ ks: { ...shapeLayer({}).ks, ...ks }, ...extra })]);

  it('carries a key\'s tangents as handles, at one speed between its keys', () => {
    const read = readLottie(moving({ p: arc, a: arc }));
    expect(read.warnings).toEqual([]);
    expect(trackFor(read.clip, 'l~p.transform.translate')).toMatchObject({
      pace: 'stop', keys: [{ value: [0, 0], handles: { out: [27.6, 0] } }, { value: [50, 50], handles: { in: [0, -27.6] } }],
    });
    // An anchor is taken away, its curve with it.
    expect(trackFor(read.clip, 'l~a.transform.translate')!.keys[1]).toMatchObject({ value: [-50, -50], handles: { in: [-0, 27.6] } });
  });

  it('turns an auto-oriented layer along its path, and lays it down as its first frame has it', () => {
    const down = { a: 1, k: [{ t: 0, s: [10, 20], ...linear }, { t: 30, s: [10, 80] }] };
    const played = playLottie(moving({ p: down }, { ao: 1 }));
    expect(played.warnings).toEqual([]);
    expect(trackFor(played.imported.clip, 'l~p.transform.motion')).toMatchObject({ face: {} });
    // The 20 px square at (10, 10) from the layer's origin, turned a quarter: it lies to the left of the path.
    const boxAt = (ms: number) => {
      played.at(ms);
      const box = worldPoseOf(played.scene, played.idOf(leaves(played.imported.nodes)[0].id!))!;
      return [box.x, box.y].map((v) => Math.round(v * 100) / 100);
    };
    const group = find(played.imported.nodes, 'l~p') as SvgGroupNode;
    expect(group.transform!.map((v) => Math.round(v * 1e6) / 1e6 + 0)).toEqual([0, 1, -1, 0, 10, 20]);
    expect(boxAt(500)).toEqual([-10, 50]);
    played.dispose();
  });

  it('says so where an auto-oriented layer\'s x and y move apart', () => {
    const x = { a: 1, k: [{ t: 0, s: [0], ...linear }, { t: 30, s: [50] }] };
    expect(readLottie(moving({ p: { s: true, x, y: still(0) } }, { ao: 1 })).warnings).toEqual([expect.stringMatching(/turns to face along its path while its x and y/)]);
  });
});
