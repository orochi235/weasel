import { useEffect, useState, type CSSProperties } from 'react';
import { DrawCanvas } from '@weasel-js/core';
import { pathFromD } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import { loadShaper, type TextShaper } from '@weasel-js/text-shaping';
import { SegmentedBar } from '@weasel-js/ui/components/Segmented';
import arabicUrl from '../assets/fonts/noto-sans-arabic-subset.ttf';
import devanagariUrl from '../assets/fonts/noto-sans-devanagari-subset.ttf';
import { DemoStage } from './DemoStage';
import { visualOrder, type ShapedString } from './shapedVisualOrder';
import s from './TextShapingDemo.module.css';

const W = 520, H = 260, EM = 72;
/** Each row's baseline, in ems below the stage's top edge (the view's y is 0). */
const APART_BASELINE = 1.1, WORD_BASELINE = 2.7;
/** A label's place beside its row: `baseline` ems down the stage, in CSS pixels. */
const rowAt = (baseline: number) => ({ '--row-baseline': `${baseline * EM}px` }) as CSSProperties;
type Face = 'arabic' | 'devanagari';
const FACE_URLS: Record<Face, string> = { arabic: arabicUrl, devanagari: devanagariUrl };

const SAMPLES = [
  { value: 'कि', label: 'कि', face: 'devanagari' },
  { value: 'क्ष', label: 'क्ष', face: 'devanagari' },
  { value: 'بيت', label: 'بيت', face: 'arabic' },
  { value: 'سلام', label: 'سلام', face: 'arabic' },
] as const satisfies readonly { value: string; label: string; face: Face }[];

const INK = { paint: { color: '#1a1a1a' } };

/** Separately shaped strings, in logical order, as paths along one line at `baseline`, in ems. */
function line(shaper: TextShaper, face: ArrayBuffer, shaped: readonly ShapedString[], baseline: number): DrawCommand[] {
  let pen = 0;
  return visualOrder(shaped).flatMap((g) => {
    const d = shaper.glyphD(face, g.gid, pen + g.dx, baseline + g.dy);
    pen += g.advance;
    return d ? [{ kind: 'path' as const, path: pathFromD(d), fill: INK }] : [];
  });
}

/** One thing the demo waits for: still loading, loaded, or failed with the reason. */
type Load<T> = { state: 'pending' } | { state: 'ready'; value: T } | { state: 'failed'; message: string };
const PENDING = { state: 'pending' } as const;

function fetchBytes(url: string, signal: AbortSignal): Promise<ArrayBuffer> {
  return fetch(url, { signal }).then((r) => {
    if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
    return r.arrayBuffer();
  });
}

export function TextShapingDemo() {
  // The shaper and each face load and fail on their own, so a sample waits only on what it uses.
  const [shaper, setShaper] = useState<Load<TextShaper>>(PENDING);
  const [faces, setFaces] = useState<Record<Face, Load<ArrayBuffer>>>({ arabic: PENDING, devanagari: PENDING });
  const [text, setText] = useState<string>(SAMPLES[0].value);

  useEffect(() => {
    // Unmounting aborts both downloads; loadShaper takes no signal, so the abort also guards its result.
    const abort = new AbortController();
    const settle = <T,>(p: Promise<T>, set: (l: Load<T>) => void) => p.then(
      (value) => { if (!abort.signal.aborted) set({ state: 'ready', value }); },
      (e: unknown) => {
        if (!abort.signal.aborted) set({ state: 'failed', message: e instanceof Error ? e.message : String(e) });
      },
    );
    void settle(loadShaper(), setShaper);
    for (const face of Object.keys(FACE_URLS) as Face[]) {
      void settle(fetchBytes(FACE_URLS[face], abort.signal), (l) => setFaces((f) => ({ ...f, [face]: l })));
    }
    return () => abort.abort();
  }, []);

  const sample = SAMPLES.find((x) => x.value === text)!;
  const face = faces[sample.face];
  const failure = shaper.state === 'failed' ? shaper.message : face.state === 'failed' ? face.message : null;
  const ready = shaper.state === 'ready' && face.state === 'ready' ? { shaper: shaper.value, face: face.value } : null;
  const shaped = ready ? ready.shaper.shape(ready.face, text) : [];
  const apart = ready ? [...text].map((c) => ({ text: c, glyphs: ready.shaper.shape(ready.face, c) })) : [];
  const commands = ready ? [
    ...line(ready.shaper, ready.face, apart, APART_BASELINE),
    ...line(ready.shaper, ready.face, [{ text, glyphs: shaped }], WORD_BASELINE),
  ] : [];
  /** A count once both are loaded, a loading note before, and no number for a sample that cannot shape. */
  const count = (n: number) => (ready ? n : failure === null ? 'loading…' : '—');

  return (
    <div className={s.demo}>
      <div className="ckd-toolbar">
        <SegmentedBar items={SAMPLES} value={text} onChange={(v) => v && setText(v)} aria-label="Sample" size="sm" />
        {failure !== null && <span role="alert" className={s.error}>{failure}</span>}
      </div>
      <div className={s.stage}>
        <dl className={s.rows}>
          <div style={rowAt(APART_BASELINE)}><dt>each character shaped alone</dt><dd className={s.count}>{count(apart.flatMap((a) => a.glyphs).length)}</dd></div>
          <div style={rowAt(WORD_BASELINE)}><dt>shaped as a word</dt><dd className={s.count} aria-label="shaped glyphs">{count(shaped.length)}</dd></div>
        </dl>
        <DemoStage width={W} height={H}>
          <DrawCanvas
            className="ckd-canvas"
            background={{ kind: 'solid', color: '#ffffff' }}
            view={{ x: -0.4, y: 0, scale: { x: EM, y: EM } }}
            draw={commands}
          />
        </DemoStage>
      </div>
    </div>
  );
}
