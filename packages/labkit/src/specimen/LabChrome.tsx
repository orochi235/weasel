import { ActionButton } from '@weasel-js/ui/components/ActionButton';
import { Bar } from '@weasel-js/ui/components/Bar';
import { FloatingPanel } from '@weasel-js/ui/components/FloatingPanel';
import { Legend, type LegendEntry } from '@weasel-js/ui/components/Legend';
import { ScaleBar } from '@weasel-js/ui/components/ScaleBar';
import { ZoomControl } from '@weasel-js/ui/components/ZoomControl';
import { useMemo, useRef, useState } from 'react';
import type { JobHandle, JobStatus } from '../job/types';
import { JobProgress } from '../primitives/JobProgress';
import { Split } from '../primitives/Split';
import { Cell } from './Cell';
import { useFocusHandoff } from './focusHandoff';
import { Section } from './Section';

const LEGEND: LegendEntry[] = [
  { key: 'contour', label: 'contour', color: 'var(--wzl-fg-muted)' },
  { key: 'floor', label: 'floor', color: 'var(--wzl-fg-subtle)', mark: 'dash' },
  { key: 'authored', label: 'authored', color: 'var(--wzl-success)', mark: 'dot' },
  { key: 'replaced', label: 'replaced', color: 'var(--wzl-danger)', mark: 'band' },
];

/** A job held partway through: Cancel puts it back to idle, which `JobProgress` hides, and Start runs it again. Each
 *  hands focus to the other's button, the only one in `box` once it has mounted. */
function useSpecimenJob(box: { readonly current: HTMLElement | null }): JobHandle {
  const [status, setStatus] = useState<JobStatus>('running');
  const handOff = useFocusHandoff();
  return useMemo(() => {
    const toOther = () => box.current?.querySelector('button');
    return {
      status,
      done: 34,
      total: 120,
      failures: [],
      error: null,
      start: () => {
        handOff(box.current, toOther);
        setStatus('running');
      },
      cancel: () => {
        handOff(box.current, toOther);
        setStatus('idle');
      },
    };
  }, [status, handOff, box]);
}

interface TrialEdits {
  /** Edits Undo can take back; one to start, so Undo has something to do and Redo nothing. */
  done: number;
  undone: number;
  /** What `done` was at the last save, or null before one. */
  savedAt: number | null;
}

/** The My Trial bar's document: a count of edits that Undo and Redo step, and whether it stands where Save last stored it. */
function useTrialEdits() {
  const [edits, setEdits] = useState<TrialEdits>({ done: 1, undone: 0, savedAt: null });
  return {
    done: edits.done,
    undone: edits.undone,
    saved: edits.savedAt === edits.done,
    undo: () =>
      setEdits((e) => (e.done > 0 ? { ...e, done: e.done - 1, undone: e.undone + 1 } : e)),
    redo: () =>
      setEdits((e) => (e.undone > 0 ? { ...e, done: e.done + 1, undone: e.undone - 1 } : e)),
    save: () => setEdits((e) => ({ ...e, savedAt: e.done })),
  };
}

export function LabChrome() {
  const [zoom, setZoom] = useState(1);
  const jobBox = useRef<HTMLDivElement>(null);
  const job = useSpecimenJob(jobBox);
  const trial = useTrialEdits();
  return (
    <Section title="Lab chrome">
      <Cell label="Bar" wide>
        <Bar label="My Trial" lead="label" roving size="sm" framed="band">
          <Bar.Group>
            <ActionButton
              label="Undo"
              onPress={trial.undo}
              disabled={trial.done === 0}
              disabledReason="Nothing to undo"
            />
            <ActionButton
              label="Redo"
              onPress={trial.redo}
              disabled={trial.undone === 0}
              disabledReason="Nothing to redo"
            />
          </Bar.Group>
          <Bar.Group end>
            <ActionButton
              label="Save"
              onPress={trial.save}
              disabled={trial.saved}
              disabledReason="Already saved"
            />
          </Bar.Group>
        </Bar>
        <span className="lk-specimen__label">
          {trial.done} {trial.done === 1 ? 'edit' : 'edits'}, {trial.saved ? 'saved' : 'unsaved'}
        </span>
      </Cell>
      <Cell label="Legend, JobProgress">
        <Legend entries={LEGEND} />
        <div ref={jobBox}>
          <JobProgress job={job} />
          {job.status === 'idle' && <ActionButton label="Start job" onPress={job.start} />}
        </div>
      </Cell>
      <Cell label="ScaleBar, ZoomControl">
        <ScaleBar zoom={zoom} />
        <ZoomControl zoom={zoom} onZoomInput={setZoom} onZoomChange={setZoom} min={0.1} max={8} />
      </Cell>
      <Cell label="FloatingPanel">
        <div className="lk-specimen__floating-host">
          <FloatingPanel anchor="top-right">
            <Legend entries={LEGEND.slice(0, 2)} />
          </FloatingPanel>
        </div>
      </Cell>
      <Cell label="Split" wide>
        <div className="lk-specimen__box">
          <Split
            sidebar={<div className="lk-specimen__pad">sidebar</div>}
            defaultWidth={160}
            minWidth={100}
            maxWidth={260}
          >
            <div className="lk-specimen__pad">content</div>
          </Split>
        </div>
      </Cell>
    </Section>
  );
}
