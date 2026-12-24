import { useContext, useState } from 'react';
import { defineInstrument, f, type ConfigOf } from '@weasel-js/labkit';
import { Bar } from '@weasel-js/ui/components/Bar';
import { Button } from '@weasel-js/ui/components/Button';
import { StatRow } from '@weasel-js/ui/components/StatRow';
import { SoundContext } from './engine';
import { NOTES, usePattern } from './pattern';

// --8<-- [start:pattern-config]
/** The lab's one lever, a slider, since a number with both bounds is one. */
export const patternConfig = f.schema({
  tempo: f.number(120).range(60, 200).step(1).suffix('bpm').label('Tempo'),
});
export type PatternConfig = ConfigOf<typeof patternConfig>;
// --8<-- [end:pattern-config]

/** The step last booked, and how far ahead of the audio clock it was booked. */
interface Booked {
  step: number;
  ahead: number;
}

/** The trial's body, made afresh for each engine: its player and its readout say nothing of the engine after. */
export function PatternPanel({ tempo }: { tempo: number }) {
  return <EnginePattern key={useContext(SoundContext).life} tempo={tempo} />;
}

/** Play, and a readout of the step last booked. A note is booked up to a lookahead before it sounds, so the readout
 *  runs that far ahead of what is heard. */
function EnginePattern({ tempo }: { tempo: number }) {
  const { engine, running, record } = useContext(SoundContext);
  const [booked, setBooked] = useState<Booked | null>(null);
  const pattern = usePattern(engine, running, tempo, (step, when, ahead) => {
    setBooked({ step, ahead });
    record({ sound: NOTES[step] ?? '', step, when, ahead });
  });
  return (
    <div className="sound-pattern">
      <Bar label="Pattern">
        <Button
          pressed={pattern.playing}
          disabled={!engine}
          disabledReason="Turn sound on first"
          onClick={pattern.toggle}
        >
          Play
        </Button>
      </Bar>
      {/* The figure that changes on every step, last. */}
      <StatRow
        className="sound-readout"
        aria-label="Last booked"
        stats={[
          { label: 'Step', value: booked ? String(booked.step + 1) : '–' },
          { label: 'Note', value: booked ? NOTES[booked.step] : '–' },
          { label: 'Ahead', value: booked ? `${booked.ahead.toFixed(1)} ms` : '–' },
        ]}
      />
    </div>
  );
}

/** A pattern of notes and its tempo. Its state is empty: the player lives in the panel, and the tempo is config, so
 *  a drag of the slider is one undo step of the trial's. */
export const patternInstrument = defineInstrument<Record<string, never>, PatternConfig>({
  name: 'pattern',
  title: 'Pattern',
  config: patternConfig,
  initialState: () => ({}),
  undo: {},
  render: (ctx) => <PatternPanel tempo={ctx.config.tempo} />,
});
