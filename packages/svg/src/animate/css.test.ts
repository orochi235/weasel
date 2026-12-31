import { describe, expect, it } from 'vitest';
import { sampleTrack, type Clip, type ClipKey, type ClipSampledTrack, type SampledTrack } from '@weasel-js/animator';
import { pathFromD } from '@weasel-js/geom';
import { parseSvg } from '../read/parse';
import { serializeSvg } from '../write/serialize';
import type { SvgNode } from '../types';
import { serializeCssAnimatedSvg } from './css';
import { dashTracksOf } from './trim';

const path = (id: string, d = 'M0 0 L50 0'): SvgNode => ({
  kind: 'path', id, path: pathFromD(d), fill: { kind: 'none' }, stroke: { paint: { kind: 'solid', color: '#000' }, width: 2 },
} as SvgNode);
const clipOf = (tracks: Record<string, ClipKey[]>, extra: Partial<Clip> = {}): Clip => ({
  version: 1, tracks: Object.entries(tracks).map(([target, keys]) => ({ kind: 'sampled', target, keys })), ...extra,
});
const keyframes = (out: string, name: string): string => new RegExp(`@keyframes ${name} \\{(.*?) \\}(?=\\n|$)`).exec(out)?.[1] ?? '';
const trackIn = (clip: Clip | undefined, target: string) => clip?.tracks.find((t) => (t as ClipSampledTrack).target === target) as ClipSampledTrack;
const at = (track: ClipSampledTrack, t: number) => sampleTrack({ kind: 'sampled', keys: track.keys } as SampledTrack<unknown>, t);

describe('serializeCssAnimatedSvg', () => {
  it('writes one animation per node and property, keyed by percent of the duration', () => {
    const out = serializeCssAnimatedSvg([path('a')], clipOf({ 'a.opacity': [{ t: 0, value: 0 }, { t: 1000, value: 1 }] }));
    expect(out).toMatch(/#a \{ animation: a-opacity 1000ms linear 1 both \}/);
    expect(keyframes(out, 'a-opacity')).toBe(' 0% { opacity: 0; animation-timing-function: linear } 100% { opacity: 1 }');
  });

  it('keeps distinct early offsets in a long pass', () => {
    const out = serializeCssAnimatedSvg([path('a')], clipOf({
      'a.opacity': [{ t: 0, value: 0 }, { t: 100, value: 1 }, { t: 101, value: 0.5 }],
    }, { duration: 1e12 }));
    const offsets = [...keyframes(out, 'a-opacity').matchAll(/([\d.e+-]+)% \{/g)].map((m) => Number(m[1]));
    expect(offsets).toHaveLength(4);
    expect(offsets[1] * 1e10).toBeCloseTo(100, 8);
    expect(offsets[2] * 1e10).toBeCloseTo(101, 8);
  });

  it('writes a bounce as a keyframe at each contact and peak, each eased by a quad bezier', () => {
    const out = serializeCssAnimatedSvg([path('a')], clipOf({ 'a.opacity': [{ t: 0, value: 1 }, { t: 1000, value: 0, easing: 'easeInBounce' }] }));
    const frames = keyframes(out, 'a-opacity');
    expect([...frames.matchAll(/([\d.]+)% \{ opacity: ([\d.]+)/g)].map((m) => [m[1], m[2]])).toEqual([
      ['0', '1'], ['4.5455', '0.9844'], ['9.0909', '1'], ['18.1818', '0.9375'], ['27.2727', '1'], ['45.4545', '0.75'], ['63.6364', '1'], ['100', '0'],
    ]);
    expect(frames).not.toContain('linear(');
    expect(frames).toContain('0% { opacity: 1; animation-timing-function: cubic-bezier(0.3333, 0.6667, 0.6667, 1) }');
  });

  it('eases each keyframe by the easing of the key after it, and repeats as the clip loops', () => {
    const out = serializeCssAnimatedSvg([path('a')], clipOf({
      'a.opacity': [{ t: 0, value: 0 }, { t: 400, value: 1, easing: { bezier: [0.4, 0, 0.2, 1] } }, { t: 800, value: 0 }],
    }, { loop: true, duration: 800 }));
    expect(out).toContain('animation: a-opacity 800ms linear infinite both');
    expect(keyframes(out, 'a-opacity')).toContain('0% { opacity: 0; animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1) } 50% { opacity: 1; animation-timing-function: linear }');
  });

  it('lowers a trim to a dash on pathLength="1"', () => {
    const out = serializeCssAnimatedSvg([path('a')], clipOf({
      'a.trim.start': [{ t: 0, value: 0.2 }], 'a.trim.end': [{ t: 0, value: 0.2 }, { t: 1000, value: 0.6 }],
    }));
    expect(out).toMatch(/<path id="a" [^>]*pathLength="1"/);
    const dash = keyframes(out, 'a-stroke-dasharray');
    expect(dash).toMatch(/ 0% \{ stroke-dasharray: 0 2.0001;.*100% \{ stroke-dasharray: 0.4 2.0001 \}/);
    expect(keyframes(out, 'a-stroke-dashoffset')).toContain('stroke-dashoffset: -0.2');
  });

  it('writes two keys at one time as a jump, the later key just after the earlier', () => {
    const out = serializeCssAnimatedSvg([path('a')], clipOf({
      'a.opacity': [{ t: 0, value: 0 }, { t: 500, value: 0 }, { t: 500, value: 1 }, { t: 1000, value: 1 }],
    }));
    expect(keyframes(out, 'a-opacity')).toMatch(/ 50% \{ opacity: 0;[^}]*\} 50.0001% \{ opacity: 1;/);
  });

  it('writes a jump at the start as its later key at 0%, the state the clip starts in', () => {
    const out = serializeCssAnimatedSvg([path('a')], clipOf({
      'a.opacity': [{ t: 0, value: 0 }, { t: 0, value: 1 }, { t: 1000, value: 0.5 }],
    }));
    expect(keyframes(out, 'a-opacity')).toBe(' 0% { opacity: 1; animation-timing-function: linear } 100% { opacity: 0.5 }');
  });

  it('writes a jump at the end with the earlier key just before 100%', () => {
    const out = serializeCssAnimatedSvg([path('a')], clipOf({
      'a.opacity': [{ t: 0, value: 0 }, { t: 1000, value: 0 }, { t: 1000, value: 1 }],
    }));
    expect(keyframes(out, 'a-opacity')).toMatch(/ 99.9999% \{ opacity: 0;[^}]*\} 100% \{ opacity: 1 \}$/);
  });

  it('lays the dash off the path through a span where the trim is empty, leaving the fill and visibility alone', () => {
    const filled = { ...path('a', 'M0 0 L50 0 L50 50 Z'), fill: { kind: 'solid', color: '#f00' } } as SvgNode;
    const out = serializeCssAnimatedSvg([filled], clipOf({
      'a.trim.start': [{ t: 0, value: 0.2 }], 'a.trim.end': [{ t: 0, value: 0.2 }, { t: 500, value: 0.2 }, { t: 1000, value: 0.6 }],
      'a.visibility': [{ t: 0, value: 'visible' }, { t: 800, value: 'hidden', easing: { steps: 1 } }],
    }));
    expect(keyframes(out, 'a-stroke-dashoffset').replace(/; animation-timing-function: linear/g, ''))
      .toBe(' 0% { stroke-dashoffset: 1 } 50% { stroke-dashoffset: 1 } 50.0001% { stroke-dashoffset: -0.2 } 100% { stroke-dashoffset: -0.2 }');
    expect([...out.matchAll(/@keyframes ([\w-]+)/g)].map((m) => m[1])).toEqual(['a-visibility', 'a-stroke-dasharray', 'a-stroke-dashoffset']);
    expect(keyframes(out, 'a-visibility')).toContain('100% { visibility: hidden }');
  });

  it.each([
    ['fractions', { start: 0, end: 1 }], ['no edges', {}], ['lengths', { end: { length: 500 } }], ['anchor pace', { start: 0, end: 1, pace: 'anchor' }],
  ])('morphs a filled path whose trim, given by %s, covers all of it', (_, trim) => {
    const warnings: string[] = [];
    const node = {
      ...path('a', 'M0 0 L50 0 L50 50 Z'), fill: { kind: 'solid', color: '#f00' },
      stroke: { paint: { kind: 'solid', color: '#000' }, width: 2, dash: [4, 2], trim },
    } as SvgNode;
    const clip = clipOf({ 'a.d': [{ t: 0, value: 'M0 0L50 0L50 50Z' }, { t: 1000, value: 'M0 0L90 0L50 50Z' }] });
    const out = serializeCssAnimatedSvg([node], clip, { onWarn: (m) => warnings.push(m) });
    expect(warnings).toEqual([]);
    expect(out.match(/<path /g)).toHaveLength(1);
    expect(keyframes(out, 'a-d')).toContain('L90 0');
  });

  it('skips with a warning a trim on a stroke with markers, which a dash does not reach', () => {
    const warnings: string[] = [];
    const node = { ...path('a'), stroke: { paint: { kind: 'solid', color: '#000' }, width: 2, markerMid: 'dot' } } as SvgNode;
    const out = serializeCssAnimatedSvg([node], clipOf({ 'a.trim.end': [{ t: 0, value: 0 }, { t: 1000, value: 1 }] }), { onWarn: (m) => warnings.push(m) });
    expect(warnings[0]).toBe("#a's trim is drawn as a dash, which SVG leaves the stroke's markers out of; its trim tracks are skipped");
    expect(out).not.toContain('pathLength');
  });

  it('warns once for an id no node has, and skips its tracks', () => {
    const warnings: string[] = [];
    const out = serializeCssAnimatedSvg([path('a')], clipOf({
      'zz.opacity': [{ t: 0, value: 0 }, { t: 1000, value: 1 }], 'zz.fill-opacity': [{ t: 0, value: 0 }, { t: 1000, value: 1 }],
    }), { onWarn: (m) => warnings.push(m) });
    expect(warnings).toEqual(['the clip moves #zz, which no node has; its tracks are skipped']);
    expect(out).not.toContain('zz');
  });

  it('skips with a warning a trim on a path of several drawn subpaths, on each of which SVG starts a dash again', () => {
    const warnings: string[] = [];
    const trim = { 'a.trim.end': [{ t: 0, value: 0.5 }, { t: 1000, value: 1 }] };
    const out = serializeCssAnimatedSvg([path('a', 'M0 0 L50 0 M0 10 L50 10')], clipOf(trim), { onWarn: (m) => warnings.push(m) });
    expect(warnings).toEqual(["#a's trim is drawn as a dash along one <path>, which SVG starts again on each of its subpaths; its trim tracks are skipped"]);
    expect(out).not.toMatch(/pathLength|dash/);
    expect(serializeCssAnimatedSvg([path('a', 'M0 0 M0 0 L50 0 M9 9')], clipOf(trim))).toContain('pathLength="1"');
  });

  it('writes a one-key track, or a clip of no duration, as a static value', () => {
    const out = serializeCssAnimatedSvg([path('a')], clipOf({ 'a.opacity': [{ t: 0, value: 0.5 }] }));
    expect(out).toContain('#a { opacity: 0.5 }');
    expect(out).not.toContain('@keyframes');
  });

  it('holds the first and last values out to 0% and 100%', () => {
    const out = serializeCssAnimatedSvg([path('a')], clipOf({ 'a.opacity': [{ t: 250, value: 0 }, { t: 500, value: 1 }] }, { duration: 1000 }));
    expect(keyframes(out, 'a-opacity')).toMatch(/^ 0% \{ opacity: 0;.*25% \{ opacity: 0;.*50% \{ opacity: 1;.*100% \{ opacity: 1 \}$/);
  });

  it('warns once for, and skips, a property the element cannot take, and a target naming none', () => {
    const warnings: string[] = [];
    const out = serializeCssAnimatedSvg([path('a')], clipOf({
      'a.r': [{ t: 0, value: 1 }, { t: 1000, value: 5 }], nodot: [{ t: 0, value: 1 }, { t: 1000, value: 5 }],
    }), { onWarn: (m) => warnings.push(m) });
    expect(warnings).toEqual(['a.r moves r, which CSS cannot animate on a path; it is skipped', 'nodot names no property after its node id; it is skipped']);
    expect(out).not.toContain('@keyframes');
  });

  it('gives a length its px, and path data its path()', () => {
    const out = serializeCssAnimatedSvg([path('a')], clipOf({
      'a.stroke-width': [{ t: 0, value: 1 }, { t: 1000, value: 3 }], 'a.d': [{ t: 0, value: 'M0 0L5 0' }, { t: 1000, value: 'M0 0L9 0' }],
    }));
    expect(keyframes(out, 'a-stroke-width')).toMatch(/0% \{ stroke-width: 1px;.*100% \{ stroke-width: 3px \}/);
    expect(keyframes(out, 'a-d')).toContain('d: path("M0 0L5 0")');
  });

  it('gives a signed length its px as it does an unsigned one', () => {
    const out = serializeCssAnimatedSvg([path('a')], clipOf({ 'a.stroke-width': [{ t: 0, value: '+20' }, { t: 1000, value: '30' }] }));
    expect(keyframes(out, 'a-stroke-width')).toMatch(/0% \{ stroke-width: \+20px;.*100% \{ stroke-width: 30px \}/);
  });

  it('repeats shorter dash patterns when cutting a tween', () => {
    const out = serializeCssAnimatedSvg([path('a')], clipOf({
      'a.stroke-dasharray': [{ t: 0, value: [4, 2] }, { t: 1000, value: [8, 4, 2, 4] }],
    }, { duration: 500 }));
    expect(keyframes(out, 'a-stroke-dasharray')).toContain('100% { stroke-dasharray: 6 3 3 3 }');
  });

  it('keeps the hue when cutting a fade to transparent', () => {
    const out = serializeCssAnimatedSvg([path('a')], clipOf({
      'a.fill': [{ t: 0, value: [1, 0, 0, 1] }, { t: 1000, value: [0, 0, 0, 0] }],
    }, { duration: 500 }));
    expect(keyframes(out, 'a-fill')).toContain('100% { fill: rgba(255, 0, 0, 0.5) }');
  });

  it('writes and frames a cut between a font-relative length and pixels', () => {
    const warnings: string[] = [];
    const out = serializeCssAnimatedSvg([path('a')], clipOf({
      'a.stroke-width': [{ t: 0, value: '0.1em' }, { t: 1000, value: '6px' }],
    }, { duration: 500 }), { onWarn: (m) => { warnings.push(m); } });
    expect(keyframes(out, 'a-stroke-width')).toContain('100% { stroke-width: calc(0.05em + 3px) }');
    expect(out).toContain('viewBox="0 -1.9 50 3.8"');
    expect(warnings).toEqual([]);
  });

  it('cuts a color or length tween at the value it shows there, rather than holding its first', () => {
    const out = serializeCssAnimatedSvg([path('a')], clipOf({
      'a.stroke': [{ t: 0, value: '#ff0000' }, { t: 1000, value: '#0000ff' }],
      'a.stroke-width': [{ t: 0, value: '2px' }, { t: 1000, value: '10px' }],
    }, { duration: 500 }));
    expect(keyframes(out, 'a-stroke')).toMatch(/0% \{ stroke: #ff0000;[^}]*\} 100% \{ stroke: rgba\(127.5, 0, 127.5, 1\) \}/);
    expect(keyframes(out, 'a-stroke-width')).toMatch(/0% \{ stroke-width: 2px;[^}]*\} 100% \{ stroke-width: 6px \}/);
  });

  it('shows a viewer asking for reduced motion each property at its end, by a later rule', () => {
    const clip = clipOf({ 'a.trim.end': [{ t: 0, value: 0 }, { t: 1000, value: 1 }], 'a.opacity': [{ t: 0, value: 0.5 }] });
    expect(serializeCssAnimatedSvg([path('a')], clip)).not.toContain('prefers-reduced-motion');
    const out = serializeCssAnimatedSvg([path('a')], clip, { reducedMotion: 'end' });
    const reduced = /@media \(prefers-reduced-motion: reduce\) \{ (.*) \}$/.exec(out.split('</style>')[0])?.[1];
    expect(reduced).toBe('#a { animation: none; stroke-dasharray: 1 2.0001; stroke-dashoffset: 0 }');
    expect(out.indexOf('#a { opacity: 0.5; animation:')).toBeLessThan(out.indexOf('@media'));
  });

  it("rests an edge with no track at the node's own trim, and drops the node's own trim and dash", () => {
    const warnings: string[] = [];
    const own = { ...path('a'), stroke: { paint: { kind: 'solid', color: '#000' }, width: 2, trim: { start: 0.25, end: 0 }, dash: [4, 2] } } as SvgNode;
    const out = serializeCssAnimatedSvg([own], clipOf({ 'a.trim.end': [{ t: 0, value: 0.5 }, { t: 1000, value: 1 }] }), { onWarn: (m) => warnings.push(m) });
    expect(keyframes(out, 'a-stroke-dashoffset')).toContain('stroke-dashoffset: -0.25');
    expect(keyframes(out, 'a-stroke-dasharray')).toMatch(/^ 0% \{ stroke-dasharray: 0.25 1.0001;/);
    expect(out).toMatch(/<path id="a" [^>]*pathLength="1"/);
    expect(out).not.toMatch(/stroke-dasharray="/);
    expect(warnings).toEqual(["#a's stroke has dashes, which this writer does not write; the stroke is written without"]);
  });

  it('times the pass from the clip as given, before any track is refused or lowered', () => {
    const outlined = { ...path('o', 'M0 0 L10 0 L10 10 L0 10 Z'), stroke: { paint: { kind: 'solid', color: '#000' }, width: 2, align: 'inner' } } as SvgNode;
    const out = serializeCssAnimatedSvg([path('a'), outlined], clipOf({
      'a.opacity': [{ t: 0, value: 0 }, { t: 1000, value: 1 }], 'o.d': [{ t: 0, value: 'M0 0L10 0' }, { t: 2000, value: 'M0 0L20 0' }],
    }, { loop: true }), { onWarn: () => {} });
    expect(out).toContain('a-opacity 2000ms linear infinite both');
    expect(keyframes(out, 'a-opacity')).toMatch(/ 50% \{ opacity: 1;[^}]*\} 100% \{ opacity: 1 \}$/);
  });

  it('writes a clip that runs for good as one pass to its last key, whatever its loop says', () => {
    const out = serializeCssAnimatedSvg([path('a')], clipOf({ 'a.opacity': [{ t: 0, value: 0 }, { t: 500, value: 1 }] }, { duration: null, loop: true }));
    expect(out).toContain('a-opacity 500ms linear 1 both');
  });

  it("leaves a node's own trim where its only trim track starts after the pass", () => {
    const warnings: string[] = [];
    const own = { ...path('a'), stroke: { paint: { kind: 'solid', color: '#000' }, width: 2, trim: { start: 0.2, end: 0.8 } } } as SvgNode;
    const out = serializeCssAnimatedSvg([own], clipOf({ 'a.trim.end': [{ t: 1000, value: 1 }, { t: 1500, value: 0.5 }] }, { duration: 500 }), { onWarn: (m) => warnings.push(m) });
    expect(out).not.toContain('pathLength');
    expect(out).not.toContain('stroke-dash');
    const element = (svg: string) => /<path id="a"[^>]*>/.exec(svg)?.[0];
    expect(element(out)).toBe(element(serializeSvg([own])));
    expect(warnings).toEqual(['a.trim.end has no key before the clip ends at 500 ms; it is skipped']);
  });

  it("rests an edge that starts after the pass at the node's own trim while the other moves", () => {
    const own = { ...path('a'), stroke: { paint: { kind: 'solid', color: '#000' }, width: 2, trim: { start: 0.25, end: 1 } } } as SvgNode;
    const out = serializeCssAnimatedSvg([own], clipOf({
      'a.trim.end': [{ t: 0, value: 0.5 }, { t: 1000, value: 1 }], 'a.trim.start': [{ t: 1500, value: 0.9 }],
    }, { duration: 1000 }), { onWarn: () => {} });
    expect([...keyframes(out, 'a-stroke-dashoffset').matchAll(/stroke-dashoffset: ([-\d.]+)/g)].map((m) => m[1])).toEqual(['-0.25', '-0.25']);
  });

  it('skips, warning, a dash track on a node whose trim is drawn as the dash, and keeps it where the trim is refused', () => {
    const warnings: string[] = [];
    const dash = [{ t: 0, value: [4, 2] }, { t: 1000, value: [8, 2] }];
    const marked = { ...path('m'), stroke: { paint: { kind: 'solid', color: '#000' }, width: 2, markerEnd: 'arrow' } } as SvgNode;
    const out = serializeCssAnimatedSvg([path('a'), marked], clipOf({
      'a.trim.end': [{ t: 0, value: 0 }, { t: 1000, value: 1 }], 'a.stroke-dasharray': dash, 'a.stroke-dashoffset': [{ t: 0, value: 0 }, { t: 1000, value: 3 }],
      'm.trim.end': [{ t: 0, value: 0 }, { t: 1000, value: 1 }], 'm.stroke-dasharray': dash,
    }), { onWarn: (m) => warnings.push(m) });
    expect(warnings).toContain("#a's stroke-dasharray track gives way to its trim, which is drawn as a dash; it is skipped");
    expect(warnings).toContain("#a's stroke-dashoffset track gives way to its trim, which is drawn as a dash; it is skipped");
    expect(out.match(/@keyframes a-stroke-dasharray/g)).toHaveLength(1);
    expect(keyframes(out, 'a-stroke-dasharray')).not.toContain('stroke-dasharray: 4 2');
    expect(keyframes(out, 'm-stroke-dasharray')).toContain('stroke-dasharray: 4 2');
  });

  it("states SVG's initial value of a paint property animated on a group on each child that does not take the group's paint", () => {
    const own = { ...path('own', 'M0 0 L50 0'), stroke: { paint: { kind: 'solid', color: '#000' }, width: 20 } } as SvgNode;
    const takes = { ...path('takes', 'M0 10 L50 10'), stroke: undefined, inherits: { stroke: true } } as SvgNode;
    const group = { kind: 'group', id: 'g', children: [own, takes] } as SvgNode;
    const out = serializeCssAnimatedSvg([group], clipOf({ 'g.stroke-linecap': [{ t: 0, value: 'butt' }, { t: 1000, value: 'square' }] }));
    expect(/<path id="own"[^>]*>/.exec(out)?.[0]).toContain('stroke-linecap="butt"');
    expect(/<path id="takes"[^>]*>/.exec(out)?.[0]).not.toContain('stroke-linecap');
  });

  it.each(['replace', 'add'] as const)('keeps a constant replacement above an earlier %s animation', (composite) => {
    const out = serializeCssAnimatedSvg([path('a')], {
      version: 1,
      tracks: [
        { kind: 'sampled', target: 'a.opacity', composite, keys: [{ t: 0, value: 0 }, { t: 1000, value: 1 }] },
        { kind: 'sampled', target: 'a.opacity', composite: 'replace', keys: [{ t: 0, value: 0.4 }] },
      ],
    }, { reducedMotion: 'end' });
    expect(keyframes(out, 'a-opacity-2')).toContain('100% { opacity: 0.4 }');
    expect(out).toContain('animation: a-opacity 1000ms linear 1 both, a-opacity-2 1000ms linear 1 both');
    if (composite === 'add') expect(out).toContain('animation-composition: add, replace');
    else expect(out).toContain('animation: none; opacity: 1; opacity: 0.4');
  });

  it('writes a track that adds onto the one beneath it with animation-composition, and skips one whose kind does not add', () => {
    const warnings: string[] = [];
    const clip: Clip = { version: 1, tracks: [
      { kind: 'sampled', target: 'a.opacity', keys: [{ t: 0, value: 0.2 }, { t: 1000, value: 0.4 }] },
      { kind: 'sampled', target: 'a.opacity', composite: 'add', keys: [{ t: 0, value: 0 }, { t: 1000, value: 0.2 }] },
      { kind: 'sampled', target: 'a.stroke-width', composite: 'add', keys: [{ t: 0, value: 3 }] },
      { kind: 'sampled', target: 'a.fill', composite: 'add', keys: [{ t: 0, value: '#000' }, { t: 1000, value: '#fff' }] },
    ] };
    const out = serializeCssAnimatedSvg([path('a')], clip, { onWarn: (m) => warnings.push(m), reducedMotion: 'end' });
    expect(out).toContain('animation: a-opacity 1000ms linear 1 both, a-opacity-2 1000ms linear 1 both, a-stroke-width 1000ms linear 1 both; animation-composition: replace, add, add');
    expect(keyframes(out, 'a-stroke-width')).toBe(' 0% { stroke-width: 3px; animation-timing-function: linear } 100% { stroke-width: 3px }');
    expect(warnings).toEqual(['a.fill adds onto the fill beneath it, which CSS cannot add for it; it is skipped']);
    expect(out).toContain('@media (prefers-reduced-motion: reduce) { #a { animation-delay: -1000ms; animation-iteration-count: 1 } }');
  });

  it('skips with a warning a trim on a path a d track gives several subpaths', () => {
    const warnings: string[] = [];
    const out = serializeCssAnimatedSvg([path('a')], clipOf({
      'a.trim.end': [{ t: 0, value: 0 }, { t: 1000, value: 0.5 }], 'a.d': [{ t: 0, value: 'M0 0L50 0' }, { t: 1000, value: 'M0 0L20 0M30 0L50 0' }],
    }), { onWarn: (m) => warnings.push(m) });
    expect(warnings).toEqual(["#a's trim is drawn as a dash along one <path>, which SVG starts again on each of its subpaths; its trim tracks are skipped"]);
    expect(out).not.toContain('pathLength');
  });

  it('skips with a warning a trim on a node not written as one path', () => {
    const warnings: string[] = [];
    const group = { kind: 'group', id: 'g', children: [path('a')] } as SvgNode;
    const filled = { ...path('f'), stroke: undefined, fill: { kind: 'solid', color: '#000' } } as SvgNode;
    // A filled path with a seated head is written as its fill and the cut shaft over it.
    const arrow = { ...path('h'), fill: { kind: 'solid', color: '#f00' }, stroke: { paint: { kind: 'solid', color: '#000' }, width: 2, markerEnd: 'arrow' } } as SvgNode;
    const out = serializeCssAnimatedSvg([group, filled, arrow], clipOf({
      'g.trim.end': [{ t: 0, value: 0 }, { t: 1000, value: 1 }], 'f.trim.end': [{ t: 0, value: 0 }, { t: 1000, value: 1 }],
      'h.trim.end': [{ t: 0, value: 0 }, { t: 1000, value: 1 }],
    }), { onWarn: (m) => warnings.push(m) });
    expect(warnings).toEqual([
      "#g's trim is drawn as a dash along one <path>, but the node is a group; its trim tracks are skipped",
      "#f's trim tracks move a stroke it does not have; they are skipped",
      "#h's trim is drawn as a dash along one <path>, but the node is not written as one; its trim tracks are skipped",
    ]);
    expect(out).not.toContain('pathLength');
  });

  it('skips with a warning a d track on a path not written as one <path> of its own geometry', () => {
    const warnings: string[] = [];
    const stroke = { paint: { kind: 'solid', color: '#000' }, width: 2 };
    const square = 'M0 0 L10 0 L10 10 L0 10 Z';
    const nodes = [
      { ...path('outlined', square), stroke: { ...stroke, align: 'inner' } },
      { ...path('pieces', 'M0 0 L10 0 M20 0 L30 0'), stroke: { ...stroke, markerEnd: 'arrow' } },
      { ...path('seated', 'M0 0 L50 0'), fill: { kind: 'solid', color: '#f00' }, stroke: { ...stroke, markerEnd: 'arrow' } },
      { ...path('cut', 'M0 0 L50 0'), stroke: { ...stroke, trim: { start: 0.25, end: 0.75 } } },
      path('plain', square),
    ] as SvgNode[];
    const morph = [{ t: 0, value: 'M0 0L10 0L10 10L0 10Z' }, { t: 1000, value: 'M0 0L20 0L20 20L0 20Z' }];
    const out = serializeCssAnimatedSvg(nodes, clipOf(Object.fromEntries(['outlined', 'pieces', 'seated', 'cut', 'plain'].map((id) => [`${id}.d`, morph]))), {
      onWarn: (m) => warnings.push(m),
    });
    expect(warnings).toEqual([
      "#outlined's d is animated on one <path>, but the node is written as an outline or as more than one element; its d track is skipped",
      "#pieces's d is animated on one <path>, but the node is written as an outline or as more than one element; its d track is skipped",
      "#seated's d is animated on one <path>, but the node is written as an outline or as more than one element; its d track is skipped",
      "#cut's d is animated on one <path>, but its stroke's trim is drawn into that path's geometry; its d track is skipped",
    ]);
    expect([...out.matchAll(/@keyframes ([\w-]+)/g)].map((m) => m[1])).toEqual(['plain-d']);
  });

  it('moves the fill of a path whose stroke is drawn apart, skipping what its elements state themselves', () => {
    const warnings: string[] = [];
    const stroke = { paint: { kind: 'solid', color: '#000' }, width: 2 };
    const nodes = [
      { ...path('outlined', 'M0 0 L10 0 L10 10 Z'), stroke: { ...stroke, align: 'inner' } },
      { ...path('pieces', 'M0 0 L10 0 M20 0 L30 0'), stroke: { ...stroke, markerEnd: 'arrow' } },
    ] as SvgNode[];
    const color = [{ t: 0, value: '#ff0000' }, { t: 1000, value: '#0000ff' }];
    const out = serializeCssAnimatedSvg(nodes, clipOf({
      'outlined.fill': color, 'outlined.stroke': color, 'outlined.opacity': [{ t: 0, value: 0 }, { t: 1000, value: 1 }], 'pieces.fill': color,
    }), { onWarn: (m) => warnings.push(m) });
    expect(out).toContain('<g id="outlined"');
    expect([...out.matchAll(/@keyframes ([\w-]+)/g)].map((m) => m[1])).toEqual(['outlined-fill', 'outlined-opacity']);
    expect(warnings).toEqual([
      'outlined.stroke moves stroke, which CSS cannot animate on a path whose stroke is drawn by elements of its own; it is skipped',
      'pieces.fill moves fill, which CSS cannot animate on a path written as more than one element; it is skipped',
    ]);
  });

  it('skips with a warning a trim whose keys are not all numbers', () => {
    const warnings: string[] = [];
    const out = serializeCssAnimatedSvg([path('a')], clipOf({
      'a.trim.start': [{ t: 0, value: 0 }], 'a.trim.end': [{ t: 0, value: '0.5' }, { t: 1000, value: 1 }],
    }), { onWarn: (m) => warnings.push(m) });
    expect(warnings).toEqual(["#a's trim holds a value that is not a number; its trim tracks are skipped"]);
    expect(out).not.toMatch(/pathLength|NaN|dash/);
  });

  it('reads a node id with a .trim segment as the id, moving its own property', () => {
    const warnings: string[] = [];
    const out = serializeCssAnimatedSvg([path('x.trim')], clipOf({ 'x.trim.opacity': [{ t: 0, value: 0 }, { t: 1000, value: 1 }] }), {
      onWarn: (m) => warnings.push(m),
    });
    expect(warnings).toEqual([]);
    expect(out).toContain('#x\\2e trim { animation: x\\2e trim-opacity 1000ms linear 1 both }');
  });

  it('reads a node id ending in .transform as the id, unless a transform type follows it', () => {
    const warnings: string[] = [];
    const out = serializeCssAnimatedSvg([path('logo.transform'), path('logo')], clipOf({
      'logo.transform.opacity': [{ t: 0, value: 0 }, { t: 1000, value: 1 }], 'logo.transform.rotate': [{ t: 0, value: 0 }, { t: 1000, value: 90 }],
    }), { onWarn: (m) => warnings.push(m) });
    expect(warnings).toEqual(['logo.transform.rotate moves a transform, which this writer does not write yet; it is skipped']);
    expect(out).toContain('#logo\\2e transform { animation: logo\\2e transform-opacity 1000ms linear 1 both }');
  });

  it('cuts a track running past the clip at either end where the pass cuts it', () => {
    const played = (keys: ClipKey[]) => {
      const warnings: string[] = [];
      const track = trackIn(parseSvg(serializeCssAnimatedSvg([path('a')], clipOf({ 'a.opacity': keys }, { duration: 1000 }), { onWarn: (m) => warnings.push(m) })).clip, 'a.opacity');
      expect(warnings).toEqual([]);
      return track;
    };
    const spans: ClipKey[][] = [undefined, 'easeOutBack', { bezier: [0.4, 0, 0.2, 1] }, { steps: 4 }, { linear: [0, 0.8, 1] }, 'easeOutBounce'].flatMap((easing) => [
      [{ t: 0, value: 0 }, { t: 2000, value: 0.5, easing }], [{ t: -500, value: 0 }, { t: 700, value: 0.5, easing }], [{ t: -500, value: 0 }, { t: 2000, value: 0.5, easing }],
    ] as ClipKey[][]);
    for (const keys of spans) {
      const back = played(keys);
      for (const t of [0, 130, 330, 610, 930]) expect(at(back, t), JSON.stringify([keys, t])).toBeCloseTo(at({ kind: 'sampled', keys }, t) as number, 2);
    }
  });

  it('keeps the turn a bezier makes before the cut, where both cut ends show one value', () => {
    const keys: ClipKey[] = [{ t: 0, value: 0.5 }, { t: 1000, value: 1, easing: { bezier: [1 / 3, 0, 2 / 3, -1 / 3] } }];
    const back = trackIn(parseSvg(serializeCssAnimatedSvg([path('a')], clipOf({ 'a.opacity': keys }, { duration: 500 }))).clip, 'a.opacity');
    for (const t of [100, 250, 333, 400, 500]) expect(at(back, t), String(t)).toBeCloseTo(at({ kind: 'sampled', keys }, t) as number, 3);
    expect(at(back, 333) as number).toBeLessThan(0.49);
  });

  it('starts a cut curve whose linear() stops lie outside its span where the curve is at the start', () => {
    const keys: ClipKey[] = [{ t: 0, value: 0 }, { t: 1000, value: 1, easing: { linear: [[0, -0.2], [1, 1.2]] } }];
    const back = trackIn(parseSvg(serializeCssAnimatedSvg([path('a')], clipOf({ 'a.opacity': keys }, { duration: 500 }))).clip, 'a.opacity');
    // At 0 itself the clip holds two keys, 0 and the 1/7 the curve starts at; the later shows, as written.
    for (const t of [1, 250, 500]) expect(at(back, t), String(t)).toBeCloseTo(at({ kind: 'sampled', keys }, t) as number, 3);
  });

  it('writes a trim edge to 7 decimals of the path, finer than other values', () => {
    const out = serializeCssAnimatedSvg([path('a')], clipOf({ 'a.trim.end': [{ t: 0, value: 0.123456789 }, { t: 1000, value: 1 }] }));
    expect(keyframes(out, 'a-stroke-dasharray')).toContain('stroke-dasharray: 0.1234568 1.0001');
  });

  it('scopes its keyframe names and selectors by idPrefix, so two exports in one page keep apart', () => {
    const clip = clipOf({ 'a.opacity': [{ t: 0, value: 0 }, { t: 1000, value: 1 }], 'a.trim.end': [{ t: 0, value: 0 }, { t: 1000, value: 1 }] });
    const [one, two] = ['one-', 'two-'].map((idPrefix) => serializeCssAnimatedSvg([path('a')], clip, { idPrefix, reducedMotion: 'end' }));
    const names = (out: string) => [...out.matchAll(/@keyframes ([\w-]+)/g)].map((m) => m[1]);
    const selectors = (out: string) => [...out.matchAll(/#([\w-]+) \{/g)].map((m) => m[1]);
    expect(names(one)).toEqual(['one-a-opacity', 'one-a-stroke-dasharray', 'one-a-stroke-dashoffset']);
    expect(new Set(selectors(one))).toEqual(new Set(['one-a']));
    expect(names(two).filter((n) => names(one).includes(n))).toEqual([]);
    expect(one).toMatch(/<path id="one-a" [^>]*pathLength="1"/);
    const read = parseSvg(one).clip?.tracks.map((t) => (t as ClipSampledTrack).target) ?? [];
    expect(read).toContain('one-a.opacity');
    expect(read.every((target) => target?.startsWith('one-a.'))).toBe(true);
  });

  it('reads back as the clip it wrote, trim as the dash it lowered to', () => {
    const clip = clipOf({
      'a.opacity': [{ t: 0, value: 0 }, { t: 500, value: 1, easing: { bezier: [0.4, 0, 0.2, 1] } }, { t: 1000, value: 0.25 }],
      'b.trim.start': [{ t: 0, value: 0 }, { t: 1000, value: 0.5 }],
      'b.trim.end': [{ t: 0, value: 0.25 }, { t: 1000, value: 1 }],
      'c.opacity': [{ t: 0, value: 0 }, { t: 500, value: 0 }, { t: 500, value: 1 }, { t: 1000, value: 1 }],
    });
    const parsed = parseSvg(serializeCssAnimatedSvg([path('a'), path('b'), path('c')], clip));
    const back = parsed.clip;
    const lowered = dashTracksOf(clip).clip;
    for (const target of ['a.opacity', 'b.stroke-dasharray', 'b.stroke-dashoffset']) {
      for (const t of [0, 250, 500, 1000]) {
        const want = at(trackIn(lowered, target), t);
        const got = at(trackIn(back, target), t);
        expect([target, t, got]).toEqual([target, t, Array.isArray(want) ? want.map((w: number) => expect.closeTo(w, 6)) : expect.closeTo(want as number, 6)]);
      }
    }
    const jump = trackIn(back, 'c.opacity');
    expect([at(jump, 499.99), at(jump, 500.01)]).toEqual([0, 1]);
    expect(parsed.warnings).toEqual([]);
  });

  it('writes a d of none bare, and path data over several lines on one', () => {
    const out = serializeCssAnimatedSvg([path('a')], clipOf({ 'a.d': [{ t: 0, value: 'M0 0\nL5 0' }, { t: 1000, value: 'none' }] }), { reducedMotion: 'end' });
    expect(keyframes(out, 'a-d')).toMatch(/0% \{ d: path\("M0 0 L5 0"\);.*100% \{ d: none \}/);
    expect(out).toContain('#a { animation: none; d: none }');
  });

  it('keeps two keys apart that differ only below the written precision', () => {
    const out = serializeCssAnimatedSvg([path('a')], clipOf({ 'a.opacity': [{ t: 0, value: 0 }, { t: 1000, value: 1 }, { t: 1000.01, value: 0.5 }, { t: 20000, value: 0 }] }));
    const offsets = [...keyframes(out, 'a-opacity').matchAll(/([\d.]+)% \{/g)].map((m) => m[1]);
    expect(new Set(offsets).size).toBe(offsets.length);
  });

  it('warns of, and skips, a fill track on text drawn with an outer stroke, and keeps its opacity', () => {
    const warnings: string[] = [];
    const node = { kind: 'text', id: 't', x: 0, y: 10, width: 20, height: 12, text: 'Hi', fill: { paint: { kind: 'solid', color: '#f00' } },
      stroke: { paint: { kind: 'solid', color: '#00f' }, width: 2, align: 'outer' } } as SvgNode;
    const out = serializeCssAnimatedSvg([node], clipOf({
      't.fill': [{ t: 0, value: [1, 0, 0, 1] }, { t: 1000, value: [0, 0, 1, 1] }],
      't.opacity': [{ t: 0, value: 0 }, { t: 1000, value: 1 }],
    }), { onWarn: (m) => warnings.push(m) });
    expect(warnings.some((w) => w.includes('t.fill') && w.includes('outer stroke'))).toBe(true);
    expect(keyframes(out, 't-fill')).toBe('');
    expect(keyframes(out, 't-opacity')).not.toBe('');
  });
});
