import { describe, expect, it } from 'vitest';
import { bindClip, sampleTrack, type ClipSampledTrack, type ClipTimelineTrack } from '@weasel-js/animator';
import { createScene, type PoseComposition, type RectPose } from '@weasel-js/core';
import { parseSvg, svgClipBinder, svgDraftSpecs, svgNodesToKitDrafts, type SvgDraftPose } from '../index';
import { cssTransformMatrix } from './cssTransformTrack';

const doc = (css: string, body: string) => `<svg xmlns="http://www.w3.org/2000/svg"><style>${css}</style>${body}</svg>`;
const track = (svg: string, target: string) => {
  const parsed = parseSvg(svg);
  return { parsed, track: parsed.clip?.tracks.find((t) => (t as ClipSampledTrack).target === target) as ClipSampledTrack | undefined };
};

describe('CSS animation import', () => {
  it('reads an animation\'s keyframes into a track named for the element and property', () => {
    const { track: t } = track(doc('@keyframes fade { from { opacity: 0 } to { opacity: 1 } } #r { animation: fade 2s linear forwards }',
      '<rect id="r" width="10" height="10"/>'), 'r.opacity');
    expect(t?.keys).toEqual([{ t: 0, value: 0 }, { t: 2000, value: 1 }]);
  });

  it('finds keyframes by the name their escapes and quotes spell, on either side', () => {
    const moves = (frames: string, animation: string) => track(
      doc(`@keyframes ${frames} { from { opacity: 0 } to { opacity: 1 } } #r { ${animation} }`, '<rect id="r" width="10" height="10"/>'), 'r.opacity',
    ).track !== undefined;
    expect(moves('f\\61 de', 'animation: fade 1s')).toBe(true);
    expect(moves('"f\\61 de"', 'animation: fade 1s')).toBe(true);
    expect(moves('fade', 'animation: 1s f\\61 de')).toBe(true);
    expect(moves('"fade\\9 in"', 'animation: "fade\tin" 1s')).toBe(true);
    expect(moves('"fade\\9 in"', 'animation: 1s "fade\\9 in"')).toBe(true);
    expect(moves('"fade  in"', 'animation:\t"fade  in"\n1s\t\n linear')).toBe(true);
    expect(moves('"fade in"', 'animation: "fade  in" 1s')).toBe(false);
    expect(moves('"a, b"', 'animation-name: "a, b"; animation-duration: 1s')).toBe(true);
  });

  it('interpolates dash patterns of different lengths, each repeated to a common one', () => {
    const { track: t } = track(doc('@keyframes dash { from { stroke-dasharray: 2 4 } to { stroke-dasharray: 1 2 3 4 } } #p { animation: dash 1s linear forwards }',
      '<path id="p" d="M0 0L10 0" stroke="black"/>'), 'p.stroke-dasharray');
    expect(t?.keys.map((k) => k.value)).toEqual([[2, 4, 2, 4], [1, 2, 3, 4]]);
    expect(t?.keys.every((k) => k.easing === undefined || !('steps' in (k.easing as object)))).toBe(true);
  });

  it('reads a shape length in percentages as the shape resolves it, from its own', () => {
    const { track: t } = track(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><style>@keyframes grow { to { width: 75% } } #r { animation: grow 1s linear forwards }</style>'
      + '<rect id="r" width="50%" height="10"/></svg>',
      'r.width',
    );
    expect(t?.keys.map((k) => k.value)).toEqual([100, 150]);
  });

  it('loops a rotation that runs forever, about its transform-origin', () => {
    const { parsed, track: t } = track(
      doc('@keyframes spin { to { transform: rotate(1turn) } } #g { animation: spin 1s linear infinite; transform-origin: 5px 5px }',
      '<g id="g"><rect width="10" height="10"/></g>'),
      'g.transform.css:r',
    );
    expect(t?.keys.map((k) => k.value)).toEqual([[5, 5, 0, 1, 0, 0, 1, 0, 0], [5, 5, 360, 1, 0, 0, 1, 0, 0]]);
    expect(parsed.clip?.loop).toBe(true);
    expect(parsed.clip?.duration).toBe(1000);
    expect(parsed.animatedTransforms?.g).toBeDefined();
  });

  it('runs an alternate pass backward, its easing reversed, and starts from the element\'s own value without keyframes for it', () => {
    const { track: t } = track(
      doc('@keyframes grow { to { stroke-width: 6 } } #p { animation: grow 1s ease-in 2 alternate forwards }',
      '<path id="p" d="M0 0L10 0" stroke="#000" stroke-width="2"/>'),
      'p.stroke-width',
    );
    expect(t?.keys.map((k) => [k.t, k.value])).toEqual([[0, 2], [1000, 6], [1000, 6], [2000, 2]]);
    expect(t?.keys[1].easing).toEqual({ bezier: [0.42, 0, 1, 1] });
    const back = (t!.keys[3].easing as { bezier: readonly number[] }).bezier;
    for (const [i, v] of [0, 0, 0.58, 1].entries()) expect(back[i]).toBeCloseTo(v, 12);
  });

  it('holds the element\'s own value through a delay and goes back to it at the end, without a fill', () => {
    const { track: t } = track(
      doc('@keyframes f { from { opacity: 0.2 } to { opacity: 1 } } #r { animation: f 1s steps(4) 500ms }',
      '<rect id="r" width="10" height="10" opacity="0.5"/>'),
      'r.opacity',
    );
    expect(t?.keys.map((k) => [k.t, k.value])).toEqual([[0, 0.5], [500, 0.2], [1500, 1], [1500, 0.5]]);
    expect(t?.keys[1].easing).toEqual({ steps: 1 });
    expect(t?.keys[2].easing).toEqual({ steps: 4, jump: 'end' });
  });

  it('carries linear() and steps() jumping at both ends onto the keys, without a warning', () => {
    const { parsed, track: t } = track(
      doc('@keyframes f { from { opacity: 0 } 50% { opacity: 0.5; animation-timing-function: steps(3, jump-both) } to { opacity: 1 } } '
        + '#r { animation: f 1s linear(0, 0.25 75%, 1) }', '<rect id="r" width="10" height="10"/>'),
      'r.opacity',
    );
    // The last segment has jumped to its first step where it starts, so what is left of it jumps at its end alone.
    expect(t?.keys.map((k) => [k.value, k.easing])).toEqual([[0, undefined], [0.5, { linear: [0, [0.25, 0.75], 1] }], [0.625, undefined], [1, { steps: 3, jump: 'end' }], [1, { steps: 1 }]]);
    expect(parsed.warnings).toEqual([]);
  });

  it('gives an animated element with no id one, and warns of an animation no @keyframes defines', () => {
    const parsed = parseSvg(doc('@keyframes f { to { opacity: 0 } } rect { animation: f 1s } circle { animation: nope 1s }',
      '<rect width="10" height="10"/><circle r="4"/>'));
    expect(parsed.clip?.tracks.map((t) => (t as ClipSampledTrack).target)).toEqual(['css-1.opacity']);
    expect(parsed.warnings.some((w) => w.includes('"nope"'))).toBe(true);
  });

  it('binds through svgClipBinder as SMIL\'s tracks do', () => {
    const parsed = parseSvg(doc('@keyframes spin { to { transform: rotate(90deg) } } @keyframes f { to { fill: #00f } } '
      + '#g { animation: spin 1s } #r { animation: f 1s }', '<g id="g"><rect id="r" width="10" height="10" fill="#f00"/></g>'));
    const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    let n = 0;
    const drafts = svgNodesToKitDrafts(parsed, () => `n${++n}`);
    for (const spec of svgDraftSpecs(drafts, { layer: 'main', composition: scene.composition as PoseComposition<SvgDraftPose> })) scene.add(spec as never);
    const binder = svgClipBinder(scene, parsed, drafts);
    expect(() => bindClip(parsed.clip!, binder)).not.toThrow();
  });

  it('eases a segment linearly where its keyframe asks for linear inside an eased animation', () => {
    const { track: t } = track(doc('@keyframes k { 0% { opacity: 0; animation-timing-function: linear } 100% { opacity: 1 } } #r { animation: k 1s forwards }',
      '<rect id="r" width="10" height="10"/>'), 'r.opacity');
    expect(t?.keys[1].easing).toBeUndefined();
  });

  it('takes the last declaration of a keyframe that CSS does, passing over an important or invalid one', () => {
    const keys = (frames: string, prop = 'opacity') => track(doc(`@keyframes k { ${frames} } #r { animation: k 1s forwards }`, '<rect id="r" width="10" height="10"/>'), `r.${prop}`).track?.keys;
    expect(keys('from { opacity: 0; opacity: 1 !important } to { opacity: .5 }')?.map((k) => k.value)).toEqual([0, 0.5]);
    expect(keys('from { opacity: 0; opacity: bogus } to { opacity: .5 }')?.map((k) => k.value)).toEqual([0, 0.5]);
    const eased = (easings: string) => keys(`from { opacity: 0; ${easings} } to { opacity: 1 }`)?.[1].easing;
    const by = (easing: string) => `animation-timing-function: ${easing};`;
    expect(eased(by('ease-in') + by('linear'))).toBeUndefined();
    expect(eased(by('ease-in, linear') + by('linear, bogus'))).toEqual({ bezier: [0.42, 0, 1, 1] });
    expect(eased(by('linear, ease-in'))).toBeUndefined();
    expect(eased(by('linear') + by('ease-in !important') + by('cubic-bezier(2, 0, 1, 1)'))).toBeUndefined();
  });

  it('reads keyframe blocks past a brace in a string, and drops one whose selector is not all offsets', () => {
    const values = (frames: string) => track(doc(`@keyframes k { ${frames} } #r { animation: k 1s forwards }`, '<rect id="r" width="10" height="10"/>'), 'r.opacity').track?.keys.map((k) => k.value);
    expect(values('from { --note: "}"; opacity: 0.25 } to { opacity: 0.5 }')).toEqual([0.25, 0.5]);
    expect(values('from { opacity: 0.25 } from, middle { opacity: 0.75 } to { opacity: 0.5 }')).toEqual([0.25, 0.5]);
    expect(values('-0%, 5e1% { opacity: 0.25 } to { opacity: 0.5 } -1%, to { opacity: 0.75 }')).toEqual([0.25, 0.25, 0.5]);
  });

  it('fades from the computed value where the keyframes give no 0% and the element sets none', () => {
    const { track: t } = track(doc('@keyframes fade { to { opacity: 0 } } #r { animation: fade 1s linear }',
      '<rect id="r" width="10" height="10"/>'), 'r.opacity');
    expect(t?.keys.map((k) => [k.t, k.value])).toEqual([[0, 1], [1000, 0], [1000, 1]]);
    const { track: f } = track(doc('@keyframes paint { to { fill: #00f } } #r { animation: paint 1s linear forwards }',
      '<g fill="#f00"><rect id="r" width="10" height="10"/></g>'), 'r.fill');
    expect(f?.keys.map((k) => k.value)).toEqual([[1, 0, 0, 1], [0, 0, 1, 1]]);
  });

  it('imports an animation of no passes after a delay without throwing', () => {
    const { track: t } = track(doc('@keyframes k { from { opacity: 0 } to { opacity: 1 } } #r { animation: k 1s 0.5s 0 both }',
      '<rect id="r" width="10" height="10"/>'), 'r.opacity');
    expect(t?.keys.map((k) => [k.t, k.value])).toEqual([[0, 0], [500, 0]]);
  });

  it('goes straight to the end for a duration of auto, which a fill holds', () => {
    const keys = (fill: string) => track(doc(`@keyframes fade { to { opacity: 0 } } #r { animation: fade 2s linear ${fill}; animation-duration: auto }`,
      '<rect id="r" width="10" height="10"/>'), 'r.opacity').track?.keys;
    expect(keys('none') ?? []).toEqual([]);
    expect(keys('forwards')?.at(-1)).toMatchObject({ t: 0, value: 0 });
  });

  it('starts a negative delay partway into its pass and loops it from 0', () => {
    const { parsed, track: t } = track(doc('@keyframes spin { to { transform: rotate(360deg) } } #g { animation: spin 1s linear -0.25s infinite }',
      '<g id="g"><rect width="10" height="10"/></g>'), 'g.transform.css:r');
    expect(t?.keys.map((k) => [k.t, (k.value as number[])[2]])).toEqual([[0, 90], [750, 360], [750, 0], [1000, 90]]);
    expect(parsed.clip?.loop).toBe(true);
    expect(parsed.clip?.duration).toBe(1000);
    expect(parsed.warnings).toEqual([]);
  });

  it('cuts a finite run with a negative delay at 0', () => {
    const { track: t } = track(doc('@keyframes k { from { opacity: 0 } to { opacity: 1 } } #r { animation: k 1s linear -0.25s forwards }',
      '<rect id="r" width="10" height="10"/>'), 'r.opacity');
    expect(t?.keys.map((k) => [k.t, k.value])).toEqual([[0, 0.25], [750, 1]]);
  });

  it('turns about 0 0, as it warns, where one transform-origin component is unreadable', () => {
    const { parsed, track: t } = track(doc('@keyframes spin { to { transform: rotate(90deg) } } #g { animation: spin 1s linear forwards; transform-origin: 10px 2ch }',
      '<g id="g"><rect width="10" height="10"/></g>'), 'g.transform.css:r');
    expect(t?.keys.at(-1)?.value).toEqual([0, 0, 90, 1, 0, 0, 1, 0, 0]);
    expect(parsed.warnings.some((w) => w.includes('0 0'))).toBe(true);
  });

  it('loops an infinite animation that moves more than one property', () => {
    const { parsed } = track(doc('@keyframes pulse { 0% { opacity: 1; fill: red } 50% { opacity: .5; fill: blue } 100% { opacity: 1; fill: red } } '
      + '#r { animation: pulse 1s infinite }', '<rect id="r" width="10" height="10"/>'), 'r.opacity');
    expect(parsed.clip?.loop).toBe(true);
    expect(parsed.clip?.duration).toBe(1000);
    expect(parsed.warnings).toEqual([]);
  });

  it('keeps a looping SMIL clip\'s loop where it agrees with the CSS, and nests it where a finite CSS animation stops it', () => {
    const smil = '<rect id="s" width="10" height="10"><animate attributeName="x" values="0;10;0" dur="1s" repeatCount="indefinite"/></rect>';
    const finite = parseSvg(doc('@keyframes k { to { opacity: 0 } } #r { animation: k 1s }', `${smil}<rect id="r" width="10" height="10"/>`));
    expect(finite.clip?.loop).toBeUndefined();
    expect(finite.clip?.duration).toBeNull();
    expect(finite.clip?.tracks[0]).toMatchObject({ kind: 'timeline', at: 0, loop: true, timeline: { duration: 1000 } });
    expect(finite.warnings).toEqual([]);
    const agrees = parseSvg(doc('@keyframes k { to { opacity: 0 } } #r { animation: k 1s infinite }', `${smil}<rect id="r" width="10" height="10"/>`));
    expect(agrees.clip?.loop).toBe(true);
    expect(agrees.clip?.duration).toBe(1000);
  });

  const valuesOf = (t: ClipSampledTrack | undefined) => t?.keys.map((k) => [k.t, k.value]);
  const shown = (t: ClipSampledTrack, at: number) => cssTransformMatrix(t.target!.split('.transform.')[1], sampleTrack({ kind: 'sampled', keys: t.keys } as never, at) as number[]);
  const near = (a: readonly number[], b: readonly number[]) => {
    for (const [i, x] of a.entries()) expect(x).toBeCloseTo(b[i], 9);
  };

  it('moves a transform of several functions function by function where every keyframe lists the same', () => {
    const { parsed, track: t } = track(doc('@keyframes k { from { transform: translate(0, 0) rotate(0) } to { transform: translate(10px, 4px) rotate(180deg) } } '
      + '#r { animation: k 1s linear }', '<rect id="r" width="10" height="10"/>'), 'r.transform.css:tr');
    expect(parsed.warnings).toEqual([]);
    expect(valuesOf(t)).toEqual([[0, [0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0]], [1000, [0, 0, 10, 4, 180, 1, 0, 0, 1, 0, 0]], [1000, [0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0]]]);
    near(shown(t!, 500), [0, 1, -1, 0, 5, 2]);
  });

  it('goes through a decomposed matrix between keyframes whose functions differ, a pair at a time', () => {
    const { track: t } = track(doc('@keyframes k { 0% { transform: rotate(0deg) } 50% { transform: rotate(90deg) } 100% { transform: scale(2) } } '
      + '#r { animation: k 2s linear forwards }', '<rect id="r" width="10" height="10"/>'), 'r.transform.css:r|M');
    expect(t?.keys.map((k) => k.t)).toEqual([0, 1000, 1000, 2000]);
    near(shown(t!, 500), [Math.SQRT1_2, Math.SQRT1_2, -Math.SQRT1_2, Math.SQRT1_2, 0, 0]);
    // Halfway from rotate(90deg) to scale(2): the angle halves and the scale goes halfway.
    const r = Math.PI / 4;
    near(shown(t!, 1500), [1.5 * Math.cos(r), 1.5 * Math.sin(r), -1.5 * Math.sin(r), 1.5 * Math.cos(r), 0, 0]);
  });

  it('turns over halfway between two keyframes a matrix with no inverse lies between, and plays the rest', () => {
    const at = (animation: string) => {
      const { parsed, track: t } = track(doc('@keyframes k { 0% { transform: scale(1) } 40% { transform: scale(0) } 60% { transform: rotate(90deg) } 100% { transform: rotate(0) } } '
        + `#r { animation: k 1s linear ${animation}; transform-origin: 5px 5px }`, '<rect id="r" width="10" height="10"/>'), 'r.transform.css:s|r');
      expect(parsed.warnings).toEqual([]);
      return (ms: number) => shown(t!, ms);
    };
    const r = Math.SQRT1_2;
    const [half, none, turned, turning] = [[0.5, 0, 0, 0.5, 2.5, 2.5], [0, 0, 0, 0, 5, 5], [0, 1, -1, 0, 10, 0], [r, r, -r, r, 5, 5 - 10 * r]];
    const want: [number, number[]][] = [[200, half], [400, none], [490, none], [510, turned], [600, turned], [800, turning]];
    const [forward, back] = [at('both'), at('reverse both')];
    for (const [ms, m] of want) {
      near(forward(ms), m);
      near(back(1000 - ms), m);
    }
  });

  it('starts from a minified transform attribute, and scales by a percentage', () => {
    const { parsed, track: t } = track(doc('@keyframes k { to { transform: translate(20px, 5px) } } #r { animation: k 1s linear both }',
      '<path id="r" d="M0 0H9" transform="translate(10-5)"/>'), 'r.transform.css:t');
    expect(parsed.warnings).toEqual([]);
    near(shown(t!, 0), [1, 0, 0, 1, 10, -5]);
    const { track: s } = track(doc('@keyframes k { from { transform: scale(100%) } to { transform: scale(150%) } } #r { animation: k 1s linear both }',
      '<rect id="r" width="10" height="10"/>'), 'r.transform.css:s');
    near(shown(s!, 500), [1.25, 0, 0, 1.25, 0, 0]);
  });

  it('reads a translation and an origin in em at the element\'s font size', () => {
    const { parsed, track: t } = track(doc('@keyframes k { to { transform: translate(2em, 1in) } } #r { animation: k 1s linear both; font-size: 20px }',
      '<rect id="r" width="10" height="10"/>'), 'r.transform.css:t');
    expect(parsed.warnings).toEqual([]);
    near(shown(t!, 1000), [1, 0, 0, 1, 40, 96]);
    const still = (style: string) => JSON.stringify(parseSvg(doc('', `<rect width="10" height="10" style="font-size: 20px; ${style}"/>`)).nodes);
    expect(still('transform: translate(2em)')).toBe(still('transform: translate(40px)'));
  });

  it('turns about a percentage transform-origin in the element\'s fill-box', () => {
    const { parsed, track: t } = track(doc('@keyframes k { to { transform: rotate(90deg) } } '
      + '#r { animation: k 1s linear forwards; transform-box: fill-box; transform-origin: 50% 50% }', '<rect id="r" x="10" y="20" width="10" height="10"/>'), 'r.transform.css:r');
    expect(parsed.warnings).toEqual([]);
    near(shown(t!, 1000), [0, 1, -1, 0, 15 + 25, 25 - 15]);
  });

  it('places a keyword origin in the viewport\'s box, and a stroke-box grows by half the stroke', () => {
    const svg = (box: string) => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50"><style>@keyframes k { to { transform: scale(2) } } '
      + `#r { animation: k 1s linear forwards; ${box} transform-origin: right bottom }</style><rect id="r" x="10" y="10" width="10" height="10" stroke="#000" stroke-width="4"/></svg>`;
    const t = (box: string) => parseSvg(svg(box)).clip!.tracks[0] as ClipSampledTrack;
    near(shown(t(''), 1000), [2, 0, 0, 2, -100, -50]);
    near(shown(t('transform-box: stroke-box;'), 1000), [2, 0, 0, 2, -22, -22]);
  });

  it('starts and ends at the element\'s own transform where the keyframes give none', () => {
    const { track: t } = track(doc('@keyframes k { 50% { transform: translate(10px, 0) rotate(90deg) } } #r { animation: k 2s linear }',
      '<rect id="r" width="10" height="10" transform="translate(4 0)"/>'), 'r.transform.css:tr');
    near(shown(t!, 0), [1, 0, 0, 1, 4, 0]);
    near(shown(t!, 1000), [0, 1, -1, 0, 10, 0]);
    near(shown(t!, 2000), [1, 0, 0, 1, 4, 0]);
  });

  it('reads a d keyframe\'s path() as the path data in it, and none as an empty path', () => {
    const { parsed, track: t } = track(doc('@keyframes k { 50% { d: path("M0 0L20 0") } to { d: none } } #r { animation: k 1s linear forwards }',
      '<path id="r" d="M0 0L10 0"/>'), 'r.d');
    expect(parsed.warnings).toEqual([]);
    // Nothing is between a path and none, so it turns over halfway there.
    expect(t?.keys.map((k) => [k.t, k.value])).toEqual([[0, 'M0 0L10 0'], [500, 'M0 0L20 0'], [750, ''], [1000, '']]);
  });

  it('adds an animation onto the element\'s own value where its composition says to', () => {
    const { parsed, track: o } = track(doc('@keyframes f { from { opacity: 0 } to { opacity: 0.5 } } #r { animation: f 1s linear forwards; animation-composition: add }',
      '<rect id="r" width="10" height="10" opacity="0.25"/>'), 'r.opacity');
    expect(parsed.warnings).toEqual([]);
    expect(valuesOf(o)).toEqual([[0, 0.25], [1000, 0.75]]);
    const { track: t } = track(doc('@keyframes k { from { transform: rotate(0) } to { transform: rotate(90deg) } } #r { animation: k 1s linear forwards; animation-composition: add }',
      '<rect id="r" width="10" height="10" transform="translate(5 0)"/>'), 'r.transform.css:tr');
    near(shown(t!, 1000), [0, 1, -1, 0, 5, 0]);
    const { track: a } = track(doc('@keyframes k { from { transform: rotate(0) } to { transform: rotate(90deg) } } #r { animation: k 1s linear forwards; animation-composition: accumulate }',
      '<rect id="r" width="10" height="10" style="transform: rotate(30deg)"/>'), 'r.transform.css:r');
    expect((a!.keys.at(-1)!.value as number[])[2]).toBe(120);
  });

  it('adds an animation onto another on the same property where its composition says to', () => {
    const parsed = parseSvg(doc('@keyframes a { to { opacity: 0 } } @keyframes b { to { opacity: 1 } } #r { animation: a 1s, b 1s; animation-composition: replace, add }',
      '<rect id="r" width="10" height="10"/>'));
    expect(parsed.warnings.filter((w) => w.includes('stack'))).toEqual([]);
    const [together, over] = parsed.clip!.tracks;
    const tracks = (together as ClipTimelineTrack).timeline.tracks as ClipSampledTrack[];
    expect(tracks.map((t) => [t.target, t.composite])).toEqual([['r.opacity', undefined], ['r.opacity', 'add']]);
    expect((over as ClipSampledTrack).keys).toEqual([{ t: 1000, value: 1 }]);
    // Its first keyframe gives no value, so it adds nothing there.
    expect(tracks[1].keys[0].value).toBe(0);
  });

  it('warns where an animation composites a transform onto another, which a clip cannot stack', () => {
    const parsed = parseSvg(doc('@keyframes a { to { transform: rotate(10deg) } } @keyframes b { to { transform: scale(2) } } #r { animation: a 1s, b 1s; animation-composition: replace, add }',
      '<rect id="r" width="10" height="10"/>'));
    expect(parsed.warnings.some((w) => w.includes('cannot stack'))).toBe(true);
  });

  it('binds a transform of several functions through svgClipBinder', () => {
    const parsed = parseSvg(doc('@keyframes k { to { transform: translate(10px, 0) scale(2) } } #r { animation: k 1s forwards }', '<rect id="r" width="10" height="10"/>'));
    const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    let n = 0;
    const drafts = svgNodesToKitDrafts(parsed, () => `n${++n}`);
    for (const spec of svgDraftSpecs(drafts, { layer: 'main', composition: scene.composition as PoseComposition<SvgDraftPose> })) scene.add(spec as never);
    const binder = svgClipBinder(scene, parsed, drafts);
    expect(binder.target?.('r.transform.css:ts')).toBeDefined();
    expect(() => bindClip(parsed.clip!, binder)).not.toThrow();
  });
});
