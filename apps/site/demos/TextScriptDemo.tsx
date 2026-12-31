import { useState, useSyncExternalStore } from 'react';
import { DrawCanvas } from '@weasel-js/core';
import { textCommandFromRuns } from '@weasel-js/renderer';
import { glyphGeneration, subscribeGlyphReady } from '@weasel-js/font';
import { solid } from '@weasel-js/paint';
import { DEFAULT_TEXT_STYLE, SCRIPT_METRICS, scriptMetricsFor } from '@weasel-js/text';
import type { StyledRun } from '@weasel-js/text';
import { Field } from '@weasel-js/ui/components/Field';
import { InlineRange } from '@weasel-js/ui/components/InlineRange';
import styles from './TextScriptDemo.module.css';
import { DemoStage } from './DemoStage';
import { fixedText } from './fixedText';

const INK = solid('#1a1a1a');
const ACCENT = solid('#c0392b');

const row = (y: number, fontSize: number, runs: StyledRun[]) =>
  textCommandFromRuns(24, y, runs, { fontSize }, undefined, undefined, undefined, { fill: { paint: INK } });

const drawRows = (baselineShift?: number, fontScale?: number) => [
  row(16, 32, [
    { text: 'H' }, { text: '2', script: 'sub' },
    { text: 'SO' }, { text: '4', script: 'sub' },
    { text: '   x' }, { text: 'n+1', script: 'super' },
    { text: '   E = mc' }, { text: '2', script: 'super' },
  ]),
  row(68, 26, [
    { text: '1' }, { text: 'st', script: 'super' },
    { text: ', 2' }, { text: 'nd', script: 'super' },
    { text: ', 3' }, { text: 'rd', script: 'super' },
    { text: '   footnote' }, { text: '7', script: 'super', fill: { paint: ACCENT } },
  ]),
  row(112, 26, [
    { text: 'underline', underline: true },
    { text: '   ' },
    { text: 'strikethrough', strikethrough: true },
    { text: '   ' },
    { text: 'overline', overline: true },
  ]),
  // The rules hang off the run's own baseline, not the line's.
  row(156, 24, [
    { text: 'a decorated ' },
    { text: 'superscript', script: 'super', underline: true, overline: true },
    { text: ' takes its rules along' },
  ]),
  row(196, 40, [
    { text: 'big ' },
    { text: 'small ', fontScale: 0.4 },
    { text: 'medium', fontScale: 0.7 },
  ]),
  // An undefined half falls back to the preset's. Placed to clear the row above and the stage's edge at the
  // sliders' extremes.
  row(280, 34, [
    { text: 'live ' },
    { text: 'shifted', script: 'super', fill: { paint: ACCENT }, baselineShift, fontScale },
    { text: ' run' },
  ]),
];

export function TextScriptDemo() {
  // The preset is the face's own OS/2 metrics once its atlas has loaded, and the
  // kit defaults before then, so read it and lay the rows out again when a face lands.
  useSyncExternalStore(subscribeGlyphReady, glyphGeneration);
  const preset = scriptMetricsFor(DEFAULT_TEXT_STYLE.fontFamily, 400, 'normal').super;
  const [shiftOverride, setShift] = useState<number>();
  const [scaleOverride, setScale] = useState<number>();
  const shift = shiftOverride ?? preset.shift;
  const scale = scaleOverride ?? preset.size;

  return (
    <div className={styles.demo}>
      <div className={styles.controls}>
        <Field orientation="row" label="Baseline shift" output={`${fixedText(shift * 100, 1)}%`}>
          <InlineRange
            min={-0.8} max={0.8} step={0.001} value={shift}
            className={styles.slider}
            onChange={(e) => setShift(Number(e.target.value))}
          />
        </Field>
        <Field orientation="row" label="Font scale" output={`${(scale * 100).toFixed(1)}%`}>
          <InlineRange
            min={0.2} max={1.5} step={0.001} value={scale}
            className={styles.slider}
            onChange={(e) => setScale(Number(e.target.value))}
          />
        </Field>
      </div>
      <p className={styles.hint}>
        Both start at the <code>script: &apos;super&apos;</code> preset, {(preset.size * 100).toFixed(1)}% size
        and {fixedText(preset.shift * 100, 1)}% rise,{' '}
        {preset === SCRIPT_METRICS.super
          // `scriptMetricsFor` hands back the kit's own preset until the face's metrics load, and for a face stating none.
          ? <>the kit&apos;s default until the font states its own.</>
          : <>read from the font&apos;s <code>OS/2</code> table.</>}
      </p>
      <DemoStage width={620} height={380}>
        <DrawCanvas
          className="ckd-canvas"
          background={solid('#ffffff')}
          draw={drawRows(shiftOverride, scaleOverride)}
        />
      </DemoStage>
    </div>
  );
}
