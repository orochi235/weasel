import { useEffect, useState, useSyncExternalStore } from 'react';
import { solid } from '@weasel-js/paint';
import { linePath } from '@weasel-js/geom';
import { asNodeId, effectivePose, SceneCanvas, useScene, type RenderLayer } from '@weasel-js/core';
import { useAnimator } from '@weasel-js/animator/react';
import { textCommandFromRuns, type DrawCommand } from '@weasel-js/renderer';
import {
  createAudioEngine, createDelayEffect, createFilterEffect, createPatternPlayer, createReverbEffect,
  impulseResponse, PARTIAL_PRESETS, spatialize,
} from '@weasel-js/audio';
import type { AudioEngine, NoteOptions, PatternEvent, SynthPatch, VoiceHandle } from '@weasel-js/audio';
import num from '@weasel-js/theme/numeric.module.css';
import { Button } from '@weasel-js/ui/components/Button';
import { Checkbox } from '@weasel-js/ui/components/Checkbox';
import { CheckboxGroup } from '@weasel-js/ui/components/CheckboxGroup';
import { InlineRange } from '@weasel-js/ui/components/InlineRange';
import { DemoStage } from './DemoStage';
import { move, pick } from '@weasel-js/editing/presets';
import { fixedText } from './fixedText';

const LISTENER = { x: 300, y: 150 };
const SPATIAL = { refDistance: 40, panWidth: 260, rolloffFactor: 1.6 };
const VOICE_LIMIT = 8;
const TEMPO = 112;
const BARS = 16;
const SOURCE = { id: 'source', x: 430, y: 70, width: 24, height: 24, fill: { paint: solid('#d4a574') } };

const EFFECTS = ['lowpass', 'echo', 'reverb'] as const;
type EffectName = typeof EFFECTS[number];

const PLUCK: SynthPatch = {
  wave: [1, 0.5, 0.33, 0.25],
  envelope: { attack: 4, decay: 140, sustain: 0.25, release: 90 },
};
/** What each bus's trigger plays. */
const TRIGGERS: Record<'sfx' | 'music', NoteOptions> = {
  sfx: { ...PLUCK, pitch: 'C5', duration: 200, gain: 0.4 },
  music: { pitch: 'E6', wave: PARTIAL_PRESETS.bell, duration: 900, gain: 0.4 },
};
/** Sixteen sixteenths: an arpeggio over two held bass notes. */
const PATTERN: PatternEvent[] = [
  ...['C4', 'E4', 'G4', 'B4', 'C5', 'B4', 'G4', 'E4'].map((pitch, i) => ({
    ...PLUCK, step: i * 2, pitch, bus: 'music', gain: 0.3,
  })),
  { step: 0, length: 7, pitch: 'C3', wave: 'triangle', bus: 'music', gain: 0.45 },
  { step: 8, length: 7, pitch: 'A2', wave: 'triangle', bus: 'music', gain: 0.45 },
];

function createKit(onStep: (step: number) => void) {
  const engine = createAudioEngine({ buses: ['sfx', 'music'], voiceLimit: VOICE_LIMIT });
  engine.setListener(LISTENER, SPATIAL);
  const { context } = engine;
  // Added bypassed, so each toggle is a click-free crossfade of one slot.
  const { inserts: chain } = engine.bus('music');
  return {
    engine,
    tap: engine.analyser(),
    pattern: createPatternPlayer(engine, { tempo: TEMPO, length: 16, events: PATTERN, onStep }),
    inserts: {
      lowpass: chain.add(createFilterEffect(context, { frequency: 700, Q: 4 }), { bypassed: true }),
      echo: chain.add(createDelayEffect(context, { time: 201, feedback: 0.4 }), { bypassed: true }),
      reverb: chain.add(createReverbEffect(context, { impulse: impulseResponse(context, 1.8), mix: 0.4 }), { bypassed: true }),
    },
  };
}

export function AudioDemo() {
  const [kit, setKit] = useState<ReturnType<typeof createKit> | null>(null);
  const [step, setStep] = useState(0);
  useEffect(() => {
    const made = createKit(setStep);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hands over the engine this effect creates
    setKit(made);
    return () => made.engine.dispose();
  }, []);
  return kit && <Mixer {...kit} step={step} />;
}

function Mixer({ engine, tap, pattern, inserts, step }: ReturnType<typeof createKit> & { step: number }) {
  const scene = useScene({ items: [SOURCE] });
  const animator = useAnimator();
  const [state, setState] = useState(engine.state());
  const [sfxVoices, setSfxVoices] = useState(0);
  const [musicVoices, setMusicVoices] = useState(0);
  const [source, setSource] = useState<VoiceHandle | null>(null);
  const [patternOn, setPatternOn] = useState(false);
  const [tempo, setTempo] = useState(TEMPO);
  const [effectsOn, setEffectsOn] = useState<EffectName[]>([]);

  useEffect(() => animator.keepAlive(), [animator]);
  useEffect(() => animator.onTick(() => {
    setState(engine.state());
    setSfxVoices(engine.activeVoices('sfx'));
    setMusicVoices(engine.activeVoices('music'));
    // A busy bus can steal the source's voice; then it is no longer playing.
    setSource((voice) => (voice?.isPlaying() ? voice : null));
  }), [animator, engine]);

  // A drag shows through pose overrides, which bump no scene version: follow them too.
  useSyncExternalStore(scene.overrides.subscribe, scene.overrides.getGeneration);
  const pose = effectivePose(scene, scene.get(asNodeId(SOURCE.id))!);
  const x = pose.x + pose.width / 2, y = pose.y + pose.height / 2;
  const spatial = spatialize({ x, y }, LISTENER, SPATIAL);
  useEffect(() => source?.setPosition({ x, y }), [source, x, y]);

  // A refused unlock leaves the context where it was, and the readout says so.
  const enable = () => { engine.unlock().catch(() => {}); };

  const toggleSource = () => {
    source?.stop(80);
    // With no `duration`, the note holds until it is stopped.
    setSource(source ? null : engine.playNote({ pitch: 196, wave: 'triangle', bus: 'music', gain: 0.35, position: { x, y } }));
  };

  const burst = () => {
    const t0 = engine.now();
    for (let i = 0; i < 50; i += 1) {
      engine.playNote({
        pitch: 98, detune: (i % 12) * 100, duration: 100, envelope: { release: 400 }, bus: 'sfx', when: t0 + i * 20, gain: 0.2,
      });
    }
  };

  const togglePattern = () => {
    if (patternOn) pattern.stop();
    else pattern.start();
    setPatternOn(pattern.isPlaying());
  };

  const overlay: RenderLayer<unknown> = {
    id: 'audio', label: 'Audio overlay',
    draw: (_data, _view, dims) => {
      const barWidth = dims.width / BARS;
      return [
        { kind: 'path', path: linePath(LISTENER, { x, y }), stroke: { paint: solid('#4a3c2e'), width: 1 } },
        {
          kind: 'path',
          path: { kind: 'rect', x: LISTENER.x - 9, y: LISTENER.y - 9, width: 18, height: 18 },
          fill: { paint: solid('#d4c4a8') },
        },
        textCommandFromRuns(
          LISTENER.x + 14, LISTENER.y + 4,
          [{ text: 'listener', fill: { paint: solid('#a89878') } }],
          { fontFamily: 'sans-serif', fontSize: 11 },
        ),
        ...Array.from(tap.bands(BARS), (level, i): DrawCommand => {
          const height = Math.max(1, level * 90);
          return {
            kind: 'path',
            path: { kind: 'rect', x: i * barWidth + 2, y: dims.height - height, width: barWidth - 4, height },
            fill: { paint: solid('#7fb069') },
          };
        }),
      ];
    },
  };

  return (
    <div className="ckd-demo">
      <div className="ckd-toolbar">
        <Button onClick={enable} disabled={state === 'running'}>enable audio</Button>
        <Button onClick={toggleSource}>{source ? 'stop source' : 'play source'}</Button>
        <Button onClick={burst}>fire 50 one-shots</Button>
        <span className={`ckd-readout ${num.numeric}`} data-testid="voice-readout">
          activeVoices sfx {sfxVoices} / {VOICE_LIMIT}, music {musicVoices} / {VOICE_LIMIT}
        </span>
        <span className="ckd-readout is-code">engine.state() = {state}</span>
      </div>
      <div className="ckd-row">
        <DemoStage width={600} height={340}>
          <SceneCanvas
            className="ckd-canvas"
            features={[pick, move]}
            scene={scene}
            animator={animator}
            layers={{ audio: { layer: overlay, before: 'scene' } }}
          />
        </DemoStage>
        <div className="ckd-panel ckd-panel-wide">
          <div className="ckd-panel-title">spatial</div>
          <dl className="ckd-meters">
            <dt>gain</dt><dd className={num.numeric}>{spatial.gain.toFixed(3)}</dd>
            <dt>pan</dt><dd className={num.numeric}>{fixedText(spatial.pan, 3)}</dd>
            <dt>distance</dt><dd className={num.numeric}>{Math.hypot(x - LISTENER.x, y - LISTENER.y).toFixed(0)}</dd>
          </dl>
          <div className="ckd-panel-title">buses</div>
          <BusRow engine={engine} bus="sfx" />
          <BusRow engine={engine} bus="music" />
          <div className="ckd-panel-title">pattern</div>
          <div className="ckd-bus">
            <Button size="sm" onClick={togglePattern}>{patternOn ? 'stop' : 'play'}</Button>
            <InlineRange
              aria-label="Tempo" min={60} max={200} step={1}
              value={tempo}
              onChange={(e) => {
                const bpm = Number(e.target.value);
                setTempo(bpm);
                pattern.setTempo(bpm);
              }}
            />
            <span className={`ckd-readout ${num.numeric}`}>{tempo} bpm, step {patternOn ? step + 1 : '–'}/16</span>
          </div>
          <div className="ckd-panel-title">music inserts</div>
          <div className="ckd-bus">
            <CheckboxGroup<EffectName>
              aria-label="Music inserts"
              orientation="horizontal"
              sweep
              items={EFFECTS.map((name) => ({ value: name, label: name }))}
              value={effectsOn}
              onChange={(on) => {
                setEffectsOn(on);
                for (const name of EFFECTS) inserts[name].bypass(!on.includes(name));
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function BusRow({ engine, bus }: { engine: AudioEngine; bus: keyof typeof TRIGGERS }) {
  const handle = engine.bus(bus);
  const [gain, setGain] = useState(1);
  const [muted, setMuted] = useState(false);
  const [soloed, setSoloed] = useState(false);
  return (
    <div className="ckd-bus">
      <span className="ckd-readout is-code">{bus}</span>
      <InlineRange
        aria-label={`${bus} gain`} min={0} max={1} step={0.01}
        value={gain}
        onChange={(e) => {
          const value = Number(e.target.value);
          setGain(value);
          handle.setGain(value, 30);
        }}
      />
      <Checkbox isSelected={muted} onChange={(on) => { setMuted(on); handle.mute(on); }}>mute</Checkbox>
      <Checkbox isSelected={soloed} onChange={(on) => { setSoloed(on); handle.solo(on); }}>solo</Checkbox>
      <Button size="sm" onClick={() => engine.playNote({ ...TRIGGERS[bus], bus })}>trigger</Button>
    </div>
  );
}
