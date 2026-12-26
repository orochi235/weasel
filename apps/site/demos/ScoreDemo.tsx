import { useEffect, useRef, useState } from 'react';
import { DrawCanvas } from '@weasel-js/core';
import { after } from '@weasel-js/registry';
import {
  createAudioEngine, createScore, readScoreCue, scoreBar, SCORE_CUES, resolveScoreMood,
} from '@weasel-js/audio';
import type { AudioEngine, Score, ScoreMood, ScoreSettings, ScoreState } from '@weasel-js/audio';
import { scoreRoll } from './score/scoreRoll';
import { Button } from '@weasel-js/ui/components/Button';
import { InlineRange } from '@weasel-js/ui/components/InlineRange';
import { SegmentedBar } from '@weasel-js/ui/components/Segmented';
import s from './ScoreDemo.module.css';
import { DemoStage } from './DemoStage';

const ROLL = { width: 560, height: 230 };
/** The bar the roll shows while nothing plays: late enough into a cue that
 *  every layer it builds up to is in. */
const BUILT_BAR = 8;

type Axis = keyof ScoreMood;

/** Each axis, its ends in words, and the parameters `resolveScoreMood` reads off it. */
const AXES: readonly {
  axis: Axis; min: number; low: string; high: string; reads: readonly (keyof ScoreSettings)[];
}[] = [
  { axis: 'valence', min: -1, low: 'dark', high: 'bright', reads: ['mode', 'register', 'spread'] },
  { axis: 'tension', min: 0, low: 'settled', high: 'dissonant', reads: ['harmony', 'layers'] },
  {
    axis: 'urgency', min: 0, low: 'still', high: 'driving',
    reads: ['tempo', 'density', 'articulation', 'harmonicRhythm', 'attack'],
  },
];

const LABELS: Partial<Record<keyof ScoreSettings, string>> = { harmonicRhythm: 'chord every' };

function shown(params: ScoreSettings, key: keyof ScoreSettings): string {
  switch (key) {
    case 'register': return `MIDI ${params.register}`;
    // Only a triad is opened; quartal and cluster chords are fixed stacks.
    case 'spread': return params.harmony === 'triadic' ? `${params.spread} oct` : `n/a (${params.harmony})`;
    case 'tempo': return `${String(params.tempo).padStart(3)} bpm`;
    case 'density': return params.density === 0 ? 'no pulse' : `${params.density} to a beat`;
    case 'harmonicRhythm': return `${params.harmonicRhythm} bar${params.harmonicRhythm === 1 ? '' : 's'}`;
    case 'attack': return `${String(params.attack).padStart(3)} ms`;
    default: return String(params[key]);
  }
}

const CUE_ITEMS = SCORE_CUES.map((c) => ({ value: c.name, label: c.name }));

const sameMood = (a: ScoreMood, b: ScoreMood): boolean =>
  a.valence === b.valence && a.tension === b.tension && a.urgency === b.urgency;

export function ScoreDemo() {
  const [mood, setMood] = useState<ScoreMood>(SCORE_CUES[1].mood);
  /** The bar sounding now, while the score plays. */
  const [heard, setHeard] = useState<ScoreState | null>(null);
  /** The user has asked for sound and not since asked it to stop: set on the
   *  press, before the browser lets audio start. */
  const [wanted, setWanted] = useState(false);
  /** The browser refused to start audio on the last press. */
  const [refused, setRefused] = useState(false);
  const kit = useRef<{ engine: AudioEngine; score: Score } | null>(null);
  /** The press asking for sound now; a stop, or a later press, replaces it. */
  const request = useRef<object | null>(null);
  /** Bars booked and not yet sounding, each waiting to be shown. */
  const pending = useRef(new Set<() => void>());

  const dropPending = (): void => {
    for (const cancel of pending.current) cancel();
    pending.current.clear();
  };

  useEffect(() => () => {
    dropPending();
    kit.current?.engine.dispose();
    kit.current = null;
  }, []);

  // `onBar` fires up to a lookahead before its bar sounds: hold each bar until
  // it does, so the readouts change with the sound.
  const show = (engine: AudioEngine, state: ScoreState, when: number): void => {
    const cancel = after(when - engine.now(), () => {
      pending.current.delete(cancel);
      setHeard(state);
    });
    pending.current.add(cancel);
  };

  const steer = (next: ScoreMood): void => {
    setMood(next);
    kit.current?.score.setMood(next);
  };

  // Built on the first press, not at mount: a context made before a gesture
  // starts suspended, and jsdom has none.
  const toggle = (): void => {
    if (request.current) {
      // A stop, whether the score is playing yet or audio is still unlocking.
      request.current = null;
      setWanted(false);
      kit.current?.score.stop();
      dropPending();
      setHeard(null);
      return;
    }
    if (typeof AudioContext === 'undefined') return;
    if (!kit.current) {
      const engine = createAudioEngine({ buses: ['music'] });
      kit.current = { engine, score: createScore(engine, { mood, onBar: (state, when) => show(engine, state, when) }) };
    }
    const built = kit.current;
    const asked = {};
    request.current = asked;
    setWanted(true);
    built.score.setMood(mood);
    setRefused(false);
    const current = () => kit.current === built && request.current === asked;
    void built.engine.unlock().then(
      () => { if (current()) built.score.start(); },
      () => {
        if (!current()) return;
        request.current = null;
        setWanted(false);
        setRefused(true);
      },
    );
  };

  // While it plays, everything shown is the bar in force; a slider's move
  // lands on the next bar line, as it does in the sound.
  const cue = heard?.cue ?? readScoreCue(mood);
  const params = heard?.params ?? resolveScoreMood(mood);
  const bar = heard?.bar ?? BUILT_BAR;
  const cueBar = heard?.cueBar ?? BUILT_BAR;
  const device = SCORE_CUES.find((c) => c.name === cue.name)!.device;

  return (
    <div className="ckd-demo">
      <div className="ckd-toolbar">
        <Button pressed={wanted} onClick={toggle}>{wanted ? 'stop' : 'play'}</Button>
        <SegmentedBar
          items={CUE_ITEMS}
          value={SCORE_CUES.find((c) => sameMood(mood, c.mood))?.name ?? null}
          onChange={(name) => { const c = SCORE_CUES.find((q) => q.name === name); if (c) steer(c.mood); }}
          aria-label="Cue"
        />
        <span className={s.bar} data-testid="bar">
          {heard ? `bar ${heard.bar + 1}, ${heard.cueBar + 1} into the cue` : refused ? 'audio blocked by the browser' : 'stopped'}
        </span>
      </div>
      <div className="ckd-row">
        <div className={s.stage}>
          <DemoStage width={ROLL.width} height={ROLL.height}>
            <DrawCanvas
              className="ckd-canvas"
              background={{ kind: 'solid', color: '#2a2622' }}
              draw={(size) => scoreRoll(scoreBar(params, bar, {}, cueBar), size)}
            />
          </DemoStage>
          <div className={s.cue}>
            <strong data-testid="cue">{cue.name}</strong>
            <span data-testid="device">{device}</span>
          </div>
          <dl className={s.weights}>
            {SCORE_CUES.map((c) => (
              <div key={c.name}>
                <dt>{c.name}</dt>
                <dd className={s.share}>{`${Math.round(cue.weights[c.name] * 100)}%`}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="ckd-panel ckd-panel-wide">
          {AXES.map(({ axis, min, low, high, reads }) => (
            <section key={axis}>
              <div className="ckd-panel-title">{axis}</div>
              <div className={s.slider}>
                <span>{low}</span>
                <InlineRange
                  aria-label={axis} min={min} max={1} step={0.05}
                  value={mood[axis]} onChange={(e) => steer({ ...mood, [axis]: Number(e.target.value) })}
                />
                <span>{high}</span>
                <span className={s.value}>{mood[axis].toFixed(2)}</span>
              </div>
              <dl className={`ckd-meters ${s.params}`}>
                {reads.map((key) => (
                  <div key={key} className={s.param}>
                    <dt>{LABELS[key] ?? key}</dt>
                    <dd className={s.reading}>{shown(params, key)}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
