import { useMemo, useState, useSyncExternalStore } from 'react';
import { solid } from '@weasel-js/paint';
import { DrawCanvas } from '@weasel-js/core';
import { textCommandFromRuns } from '@weasel-js/renderer';
import { glyphGeneration, subscribeGlyphReady } from '@weasel-js/font';
import { DEFAULT_TEXT_STYLE, SCRIPT_METRICS, scriptMetricsFor } from '@weasel-js/text';
import type { StyledRun, TextStyle } from '@weasel-js/text';
import { Field } from '@weasel-js/ui/components/Field';
import { InlineRange } from '@weasel-js/ui/components/InlineRange';
import styles from './TextScriptDemo.module.css';
import { DemoStage } from './DemoStage';
import { fixedText } from './fixedText';

const W = 620, H = 380;

const INK = solid('#1a1a1a');
const ACCENT = solid('#c0392b');

interface Row { y: number; fontSize: number; runs: StyledRun[] }

const row = (y: number, fontSize: number, runs: StyledRun[]): Row => ({ y, fontSize, runs });

/** The row the sliders drive: the bare preset until a slider overrides a half. */
const liveRuns = (shift?: number, scale?: number): StyledRun[] => [
  { text: 'live ' },
  {
    text: 'shifted', script: 'super', fill: { paint: ACCENT },
    ...(shift !== undefined ? { baselineShift: shift } : {}),
    ...(scale !== undefined ? { fontScale: scale } : {}),
  },
  { text: ' run' },
];

const ROWS = [
  // The pair `script` exists for: a formula and an exponent, each one run
  // list with no positioning arithmetic at the call site.
  row(16, 32, [
    { text: 'H' }, { text: '2', script: 'sub' },
    { text: 'SO' }, { text: '4', script: 'sub' },
    { text: '   x' }, { text: 'n+1', script: 'super' },
    { text: '   E = mc' }, { text: '2', script: 'super' },
  ]),

  // Ordinals — the other everyday superscript, and the one where the size
  // scale carries more of the look than the rise does.
  row(68, 26, [
    { text: '1' }, { text: 'st', script: 'super' },
    { text: ', 2' }, { text: 'nd', script: 'super' },
    { text: ', 3' }, { text: 'rd', script: 'super' },
    { text: '   footnote' }, { text: '7', script: 'super', fill: { paint: ACCENT } },
  ]),

  // All three decorations at once, so their offsets read against each other
  // rather than one at a time.
  row(112, 26, [
    { text: 'underline', underline: true },
    { text: '   ' },
    { text: 'strikethrough', strikethrough: true },
    { text: '   ' },
    { text: 'overline', overline: true },
  ]),

  // A shifted run carries its own rules with it: they hang off its displaced
  // baseline, not the line's.
  row(156, 24, [
    { text: 'a decorated ' },
    { text: 'superscript', script: 'super', underline: true, overline: true },
    { text: ' takes its rules along' },
  ]),

  // Three sizes on one baseline.
  row(196, 40, [
    { text: 'big ' },
    { text: 'small ', fontScale: 0.4 },
    { text: 'medium', fontScale: 0.7 },
  ]),

];

// Placed for the sliders' extremes at a 150% scale (a 51 px run, whose unshifted ascent sets the line's baseline
// about 49 px below LIVE_Y). Raised 80% of the 34 px base, its ink tops out about 27 px above LIVE_Y, clear of the
// 40 px row above, which ends near y = 244; lowered 80%, its descent ends about 89 px below LIVE_Y, inside H.
const LIVE_Y = 280, LIVE_SIZE = 34;

const drawRow = ({ y, fontSize, runs }: Row) => textCommandFromRuns(
  24, y, runs, { fontSize } as TextStyle, undefined, undefined, undefined, { fill: { paint: INK } },
);

export function TextScriptDemo() {
  // The preset is the face's own OS/2 metrics once its atlas has loaded, and
  // the kit defaults before then, so read it again when a face lands.
  const generation = useSyncExternalStore(subscribeGlyphReady, glyphGeneration);
  const preset = scriptMetricsFor(DEFAULT_TEXT_STYLE.fontFamily, 400, 'normal').super;
  const [shiftOverride, setShift] = useState<number>();
  const [scaleOverride, setScale] = useState<number>();
  const shift = shiftOverride ?? preset.shift;
  const scale = scaleOverride ?? preset.size;

  const commands = useMemo(
    () => [...ROWS, row(LIVE_Y, LIVE_SIZE, liveRuns(shiftOverride, scaleOverride))].map(drawRow),
    // `generation` re-lays the rows out when a face lands.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [shiftOverride, scaleOverride, generation],
  );

  return (
    <div className={styles.demo}>
      <div className={styles.controls}>
        <Field orientation="row" label="Baseline shift" output={`${fixedText(shift * 100, 1)}%`}>
          <InlineRange
            min={-0.8} max={0.8} step={0.001} value={shift}
            className={styles.slider}
            aria-label="Baseline shift"
            data-testid="shift"
            onChange={(e) => setShift(Number(e.target.value))}
          />
        </Field>
        <Field orientation="row" label="Font scale" output={`${(scale * 100).toFixed(1)}%`}>
          <InlineRange
            min={0.2} max={1.5} step={0.001} value={scale}
            className={styles.slider}
            aria-label="Font scale"
            data-testid="scale"
            onChange={(e) => setScale(Number(e.target.value))}
          />
        </Field>
      </div>
      <p className={styles.hint}>
        Both start at the <code>script: &apos;super&apos;</code> preset —{' '}
        {(preset.size * 100).toFixed(1)}% size,{' '}
        {fixedText(preset.shift * 100, 1)}% rise,{' '}
        {preset === SCRIPT_METRICS.super
          // `scriptMetricsFor` hands back the kit's own preset until the face's metrics load, and for a face stating none.
          ? <>the kit&apos;s default, until the font states its own.</>
          : <>read from the font&apos;s <code>OS/2</code> table.</>}
      </p>
      <DemoStage width={W} height={H}>
        <DrawCanvas
          className="ckd-canvas"
          background={{ kind: 'solid', color: '#ffffff' }}
          draw={commands}
        />
      </DemoStage>
    </div>
  );
}
