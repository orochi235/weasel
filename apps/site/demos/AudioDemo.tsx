import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { solid, type Fill } from '@weasel-js/paint';
import { asNodeId, effectivePose, SceneCanvas, useScene } from '@weasel-js/core';
import { PATH_L, PATH_M } from '@weasel-js/geom';
import { textCommandFromRuns, type DrawCommand } from '@weasel-js/renderer';
import { useAnimator } from '@weasel-js/animator/react';
import type { RenderLayer } from '@weasel-js/core';
import {
  createAudioEngine, createDelayEffect, createFilterEffect, createPatternPlayer,
  createReverbEffect, spatialize,
} from '@weasel-js/audio';
import type {
  AnalyserTap, AudioEngine, InsertSlot, PatternEvent, PatternPlayer, SoundHandle, SynthPatch,
  VoiceHandle,
} from '@weasel-js/audio';
import num from '@weasel-js/theme/numeric.module.css';
import { Button } from '@weasel-js/ui/components/Button';
import { Checkbox } from '@weasel-js/ui/components/Checkbox';
import { CheckboxGroup } from '@weasel-js/ui/components/CheckboxGroup';
import { InlineRange } from '@weasel-js/ui/components/InlineRange';
import { DemoStage } from './DemoStage';
import { useSelection } from '@weasel-js/editing';
import { move, pick } from '@weasel-js/editing/presets';
import { fixedText } from './fixedText';

interface Dot { id: string; x: number; y: number; width: number; height: number; fill: Fill }

const W = 600, H = 340;
const LISTENER = { x: W / 2, y: 150 };
const SPATIAL = { refDistance: 40, panWidth: 260, rolloffFactor: 1.6 };
const BUSES = ['sfx', 'music'] as const;
type Bus = typeof BUSES[number];
const BARS = 16;
const SOURCE: Dot[] = [{ id: 'source', x: 430, y: 70, width: 24, height: 24, fill: { paint: solid('#d4a574') } }];

interface ToneSpec { freq: number; ms: number; decay: number }

/** Fill a mono buffer with a decaying sine. A sustained tone is snapped to a
 *  whole number of cycles — a partial cycle clicks on every loop boundary. */
function makeTone(ctx: AudioContext, { freq, ms, decay }: ToneSpec): AudioBuffer {
  const seconds = ms / 1000;
  const frames = decay > 0
    ? Math.floor(ctx.sampleRate * seconds)
    : Math.round((Math.max(1, Math.round(freq * seconds)) / freq) * ctx.sampleRate);
  const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i += 1) {
    const t = i / ctx.sampleRate;
    const env = decay > 0 ? Math.exp(-decay * t) : 1;
    data[i] = Math.sin(2 * Math.PI * freq * t) * env * 0.5;
  }
  return buffer;
}

/** A stereo impulse of decaying noise: a small room, with no file to load. */
function makeImpulse(ctx: AudioContext, seconds: number): AudioBuffer {
  const frames = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, frames, ctx.sampleRate);
  for (let c = 0; c < 2; c += 1) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < frames; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / frames) ** 3;
    }
  }
  return buffer;
}

const EFFECTS = ['lowpass', 'echo', 'reverb'] as const;
type EffectName = typeof EFFECTS[number];

const TONES: Record<string, ToneSpec> = {
  pluck: { freq: 523, ms: 400, decay: 9 },
  thud: { freq: 98, ms: 600, decay: 7 },
  bell: { freq: 1319, ms: 900, decay: 4 },
  bed: { freq: 196, ms: 1000, decay: 0 },
};

const PLUCK: SynthPatch = {
  wave: [1, 0.5, 0.33, 0.25],
  envelope: { attack: 4, decay: 140, sustain: 0.25, release: 90 },
};
/** Sixteen sixteenths: an arpeggio over two held bass notes. */
const PATTERN: PatternEvent[] = [
  ...['C4', 'E4', 'G4', 'B4', 'C5', 'B4', 'G4', 'E4'].map((pitch, i) => ({
    ...PLUCK, step: i * 2, pitch, bus: 'music', gain: 0.3,
  })),
  { step: 0, length: 7, pitch: 'C3', wave: 'triangle', bus: 'music', gain: 0.45 },
  { step: 8, length: 7, pitch: 'A2', wave: 'triangle', bus: 'music', gain: 0.45 },
];

interface Kit {
  engine: AudioEngine;
  sounds: Record<string, SoundHandle>;
  tap: AnalyserTap;
  pattern: PatternPlayer;
  inserts: Record<EffectName, InsertSlot>;
}

export function AudioDemo() {
  const scene = useScene<Dot>({ items: SOURCE });
  const selection = useSelection({ scene });
  const animator = useAnimator();

  const [kit, setKit] = useState<Kit | null>(null);
  const [state, setState] = useState<AudioContextState>('suspended');
  const [voices, setVoices] = useState<Record<Bus, number>>({ sfx: 0, music: 0 });
  const [gains, setGains] = useState<Record<Bus, number>>({ sfx: 1, music: 1 });
  const [muted, setMuted] = useState<Record<Bus, boolean>>({ sfx: false, music: false });
  const [soloed, setSoloed] = useState<Record<Bus, boolean>>({ sfx: false, music: false });
  const [sourcePlaying, setSourcePlaying] = useState(false);
  const [patternOn, setPatternOn] = useState(false);
  const [tempo, setTempo] = useState(112);
  const [patternStep, setPatternStep] = useState(0);
  const [effectsOn, setEffectsOn] = useState<Record<EffectName, boolean>>(
    { lowpass: false, echo: false, reverb: false },
  );
  const step = useRef(0);
  const bands = useRef<Float32Array>(new Float32Array(BARS));
  const sourceVoice = useRef<VoiceHandle | null>(null);

  useEffect(() => {
    const engine = createAudioEngine({ buses: [...BUSES], voiceLimit: 8 });
    engine.setListener(LISTENER, SPATIAL);
    const sounds = Object.fromEntries(
      Object.entries(TONES).map(
        ([name, spec]) => [name, engine.register(makeTone(engine.context, spec))] as const,
      ),
    );
    const pattern = createPatternPlayer(engine, {
      tempo: 112, length: 16, events: PATTERN, onStep: (s) => { step.current = s; },
    });
    // Added bypassed, so each toggle is a click-free crossfade of one slot.
    const chain = engine.bus('music').inserts;
    const inserts = {
      lowpass: chain.add(createFilterEffect(engine.context, { frequency: 700, Q: 4 }), { bypassed: true }),
      echo: chain.add(createDelayEffect(engine.context, { time: 201, feedback: 0.4 }), { bypassed: true }),
      reverb: chain.add(
        createReverbEffect(engine.context, { impulse: makeImpulse(engine.context, 1.8), mix: 0.4 }),
        { bypassed: true },
      ),
    };
    setKit({ engine, sounds, tap: engine.analyser(), pattern, inserts });
    return () => { engine.dispose(); };
  }, []);

  useEffect(() => animator.keepAlive(), [animator]);
  useEffect(() => animator.onTick(() => {
    if (!kit) return;
    bands.current = kit.tap.bands(BARS);
    setState(kit.engine.state());
    const sfx = kit.engine.activeVoices('sfx');
    const music = kit.engine.activeVoices('music');
    setVoices((v) => (v.sfx === sfx && v.music === music ? v : { sfx, music }));
    setPatternStep(step.current);
    // A busy bus can steal the looping source; then it is no longer playing.
    if (sourceVoice.current && !sourceVoice.current.isPlaying()) {
      sourceVoice.current = null;
      setSourcePlaying(false);
    }
  }), [animator, kit]);

  // A drag shows through pose overrides, which bump no scene version: follow them too.
  useSyncExternalStore(scene.overrides.subscribe, scene.overrides.getGeneration);
  const node = scene.get(asNodeId('source'));
  const pose = (node ? effectivePose(scene, node) : SOURCE[0]) as Dot;
  const center = { x: pose.x + pose.width / 2, y: pose.y + pose.height / 2 };
  const spatial = spatialize(center, LISTENER, SPATIAL);

  const cx = center.x, cy = center.y;
  useEffect(() => {
    sourceVoice.current?.setPosition({ x: cx, y: cy });
  }, [cx, cy]);

  // A refused unlock leaves the context where it was, and the readout says so.
  const enable = (): void => {
    if (!kit) return;
    const refresh = () => setState(kit.engine.state());
    void kit.engine.unlock().then(refresh, refresh);
  };

  const toggleSource = (): void => {
    if (!kit) return;
    if (sourceVoice.current) {
      sourceVoice.current.stop(80);
      sourceVoice.current = null;
      setSourcePlaying(false);
      return;
    }
    sourceVoice.current = kit.engine.play(kit.sounds.bed, {
      bus: 'music', loop: true, gain: 0.7, position: center,
    });
    setSourcePlaying(true);
  };

  const togglePattern = (): void => {
    if (!kit) return;
    if (kit.pattern.isPlaying()) kit.pattern.stop();
    else kit.pattern.start();
    setPatternOn(kit.pattern.isPlaying());
  };
  const changeTempo = (bpm: number): void => {
    setTempo(bpm);
    kit?.pattern.setTempo(bpm);
  };

  const setBusGain = (bus: Bus, value: number): void => {
    setGains((g) => ({ ...g, [bus]: value }));
    kit?.engine.bus(bus).setGain(value, 30);
  };
  const setBusMute = (bus: Bus, on: boolean): void => {
    setMuted((m) => ({ ...m, [bus]: on }));
    kit?.engine.bus(bus).mute(on);
  };
  const setBusSolo = (bus: Bus, on: boolean): void => {
    setSoloed((s) => ({ ...s, [bus]: on }));
    kit?.engine.bus(bus).solo(on);
  };

  const toggleEffect = (name: EffectName, on: boolean): void => {
    setEffectsOn((e) => ({ ...e, [name]: on }));
    kit?.inserts[name].bypass(!on);
  };

  const trigger = (bus: Bus): void => {
    if (!kit) return;
    kit.engine.play(bus === 'sfx' ? kit.sounds.pluck : kit.sounds.bell, { bus, gain: 0.6 });
  };

  const burst = (): void => {
    if (!kit) return;
    const t0 = kit.engine.now();
    for (let i = 0; i < 50; i += 1) {
      kit.engine.play(kit.sounds.thud, {
        bus: 'sfx', when: t0 + i * 20, gain: 0.35, detune: (i % 12) * 100,
      });
    }
  };

  const overlay: RenderLayer<unknown> = {
    id: 'audio', label: 'Audio overlay',
    draw: (_data, _view, dims) => {
      const cmds: DrawCommand[] = [
        {
          kind: 'path',
          path: {
            kind: 'polygon',
            commands: new Uint8Array([PATH_M, PATH_L]),
            coords: new Float32Array([LISTENER.x, LISTENER.y, center.x, center.y]),
            fillRule: 'nonzero',
          },
          stroke: { paint: { color: '#4a3c2e' }, width: 1 },
        },
        {
          kind: 'path',
          path: { kind: 'rect', x: LISTENER.x - 9, y: LISTENER.y - 9, width: 18, height: 18 },
          fill: { paint: { color: '#d4c4a8' } },
        },
        textCommandFromRuns(
          LISTENER.x + 14, LISTENER.y + 4,
          [{ text: 'listener', fill: { paint: { kind: 'solid', color: '#a89878' } } }],
          { fontFamily: 'sans-serif', fontSize: 11 },
        ),
      ];
      const barW = dims.width / BARS;
      for (let i = 0; i < BARS; i += 1) {
        const h = Math.max(1, bands.current[i] * 90);
        cmds.push({
          kind: 'path',
          path: { kind: 'rect', x: i * barW + 2, y: dims.height - h, width: barW - 4, height: h },
          fill: { paint: { color: '#7fb069' } },
        });
      }
      return cmds;
    },
  };

  return (
    <div className="ckd-demo">
      <div className="ckd-toolbar">
        <Button onClick={enable} disabled={!kit || state === 'running'}>enable audio</Button>
        <Button onClick={toggleSource} disabled={!kit}>{sourcePlaying ? 'stop source' : 'play source'}</Button>
        <Button onClick={burst} disabled={!kit}>fire 50 one-shots</Button>
        <span className={`ckd-readout ${num.numeric}`} data-testid="voice-readout">
          activeVoices sfx {voices.sfx} / 8, music {voices.music} / 8
        </span>
        <span className="ckd-readout is-code">engine.state() = {state}</span>
      </div>
      <div className="ckd-row">
        <DemoStage width={W} height={H}>
          <SceneCanvas features={[pick, move]}
            className="ckd-canvas"
            scene={scene}
            selection={selection}
            animator={animator}
            layers={{
              audio: { layer: overlay, before: 'scene' },
              selectionOverlay: { handles: false },
            }}
          />
        </DemoStage>
        <div className="ckd-panel ckd-panel-wide">
          <div className="ckd-panel-title">spatial</div>
          <dl className="ckd-meters">
            <dt>gain</dt><dd className={num.numeric}>{spatial.gain.toFixed(3)}</dd>
            <dt>pan</dt><dd className={num.numeric}>{fixedText(spatial.pan, 3)}</dd>
            <dt>distance</dt><dd className={num.numeric}>{Math.hypot(center.x - LISTENER.x, center.y - LISTENER.y).toFixed(0)}</dd>
          </dl>
          <div className="ckd-panel-title">buses</div>
          {BUSES.map((bus) => (
            <div className="ckd-bus" key={bus}>
              <span className="ckd-readout is-code">{bus}</span>
              <InlineRange
                aria-label={`${bus} gain`} min={0} max={1} step={0.01}
                value={gains[bus]} onChange={(e) => setBusGain(bus, Number(e.target.value))}
              />
              <Checkbox isSelected={muted[bus]} onChange={(on) => setBusMute(bus, on)}>mute</Checkbox>
              <Checkbox isSelected={soloed[bus]} onChange={(on) => setBusSolo(bus, on)}>solo</Checkbox>
              <Button size="sm" onClick={() => trigger(bus)} disabled={!kit}>trigger</Button>
            </div>
          ))}
          <div className="ckd-panel-title">pattern</div>
          <div className="ckd-bus">
            <Button size="sm" onClick={togglePattern} disabled={!kit}>{patternOn ? 'stop' : 'play'}</Button>
            <InlineRange
              aria-label="Tempo" min={60} max={200} step={1}
              value={tempo} onChange={(e) => changeTempo(Number(e.target.value))}
            />
            <span className={`ckd-readout ${num.numeric}`}>{tempo} bpm, step {patternOn ? patternStep + 1 : '–'}/16</span>
          </div>
          <div className="ckd-panel-title">music inserts</div>
          <div className="ckd-bus">
            <CheckboxGroup<EffectName>
              aria-label="Music inserts"
              orientation="horizontal"
              sweep
              disabled={!kit}
              items={EFFECTS.map((name) => ({ value: name, label: name }))}
              value={EFFECTS.filter((name) => effectsOn[name])}
              onChange={(on) => { for (const name of EFFECTS) toggleEffect(name, on.includes(name)); }}
            />
          </div>
        </div>
      </div>
      <div className="ckd-hint">
        The context starts <code>suspended</code> — nothing sounds until
        <strong> enable audio</strong> resumes it from a user gesture. Drag the orange dot:
        the readouts are <code>spatialize()</code>, the same pure function the engine applies
        to the looping voice through <code>setPosition</code>. The bars are
        <code> analyser().bands(16)</code> on master. <strong>fire 50 one-shots</strong>
        books fifty plays 20 ms apart against the audio clock; the per-bus limit is 8, so the
        pool steals rather than piling up. The <strong>pattern</strong> is
        <code> createPatternPlayer</code> booking <code>playNote</code> synth voices a step at a
        time on <code>music</code>; a tempo change lands on the next step. The
        <strong> music inserts</strong> are a filter, a delay, and a convolution reverb in the bus's
        <code> inserts</code> chain; each checkbox is <code>bypass()</code>, a crossfade rather
        than a rewire.
      </div>
    </div>
  );
}
