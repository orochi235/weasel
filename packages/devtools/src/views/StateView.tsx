/**
 * The State tab: selection, view, the active tool and the overlay flags, with
 * the two the panel may steer. Overlay flags and probes change with no notice,
 * so this also polls while the tab is open.
 */
import { useState, type ReactElement } from 'react';
import { DEBUG_FEATURES } from '@weasel-js/core';
import { Code } from '@weasel-js/ui/components/Code';
import { Select } from '@weasel-js/ui/components/Select';
import { CheckboxGroup } from '@weasel-js/ui/components/CheckboxGroup';
import { REREAD_MS, usePoll, useRootQuery } from '../hooks';
import type { DevtoolsClient } from '../client';
import type { DevtoolsViewProps } from '../tabs';
import { ValueView } from './ValueView';
import s from './StateView.module.css';

/** The tool picker's value for "no tool": a select key cannot be null. */
const NO_TOOL = '\u0000none';

/** A flag the panel sent the page, shown in place of the page's own until a read made after it settled comes back. */
interface OverlayWrite { on: boolean; settled: boolean }

const NO_WRITES: ReadonlyMap<string, OverlayWrite> = new Map();

/** The root's state, with the overlay flags as last requested laid over the page's, so each press builds on the one before. */
function useSteeredState(client: DevtoolsClient, rootId: string) {
  const [writes, setWrites] = useState(NO_WRITES);
  const state = useRootQuery(client, rootId, ['selection', 'view', 'tool'], async () => {
    const acknowledged = [...writes].filter(([, write]) => write.settled);
    const snapshot = await client.request(rootId, { type: 'get-state' });
    return { snapshot, acknowledged };
  });
  usePoll(state.refresh, REREAD_MS, true);
  const [shown, setShown] = useState({ client, rootId, data: state.data });
  if (shown.client !== client || shown.rootId !== rootId) {
    setShown({ client, rootId, data: undefined });
    setWrites(NO_WRITES);
  } else if (shown.data !== state.data) {
    setShown({ client, rootId, data: state.data });
    const done = (state.data?.acknowledged ?? []).filter(([flag, write]) => writes.get(flag) === write).map(([flag]) => flag);
    if (done.length > 0) setWrites(new Map([...writes].filter(([flag]) => !done.includes(flag))));
  }

  const overlays = DEBUG_FEATURES.filter((flag) => writes.get(flag)?.on ?? state.data?.snapshot.overlays[flag] === true);
  const setOverlays = (on: readonly string[]): void => {
    const changed = DEBUG_FEATURES.filter((flag) => on.includes(flag) !== overlays.includes(flag));
    if (changed.length === 0) return;
    const sent = changed.map((flag) => [flag, { on: on.includes(flag), settled: false }] as const);
    setWrites((prev) => new Map([...prev, ...sent]));
    const settled = (): void => {
      for (const [, write] of sent) write.settled = true;
      state.refresh();
    };
    client.request(rootId, { type: 'set-overlays', overlays: Object.fromEntries(sent.map(([flag, { on }]) => [flag, on])) })
      .then(settled, settled);
  };
  return { state, overlays, setOverlays };
}

export function StateView({ client, rootId }: DevtoolsViewProps): ReactElement {
  const { state, overlays, setOverlays } = useSteeredState(client, rootId);
  if (state.error) return <p className={s.note}>{state.error}</p>;
  const st = state.data?.snapshot;
  if (!st) return <p className={s.note}>Loading…</p>;

  const steer = (p: Promise<unknown>): void => { p.then(state.refresh, state.refresh); };
  const probes = Object.entries(st.probes);

  return (
    <div className={s.state}>
      <section className={s.section} aria-label="Selection">
        <h3 className={s.heading}>Selection <span className={s.count}>{st.selection.length}</span></h3>
        {st.selection.length === 0
          ? <p className={s.note}>Nothing selected.</p>
          : <div className={s.ids}>{st.selection.map((id) => <Code key={id} size="sm">{id}</Code>)}</div>}
      </section>

      <section className={s.section} aria-label="Tool">
        <h3 className={s.heading}>Tool</h3>
        <Select
          aria-label="Active tool"
          width="fit"
          selectedKey={st.activeTool ?? NO_TOOL}
          onSelectionChange={(key) => {
            steer(client.request(rootId, { type: 'set-tool', toolId: key === NO_TOOL ? null : key }));
          }}
          options={[{ value: NO_TOOL, label: 'none' }, ...st.tools.map((t) => ({ value: t, label: t }))]}
        />
      </section>

      <section className={s.section} aria-label="Overlays">
        <h3 className={s.heading}>Overlays</h3>
        <CheckboxGroup
          aria-label="Overlays"
          control="switch"
          orientation="horizontal"
          sweep
          items={DEBUG_FEATURES.map((flag) => ({ value: flag, label: flag }))}
          value={overlays}
          onChange={setOverlays}
        />
      </section>

      <section className={s.section} aria-label="View">
        <h3 className={s.heading}>View</h3>
        <ValueView value={st.view} label="View" />
      </section>

      <section className={s.section} aria-label="Probes">
        <h3 className={s.heading}>Probes</h3>
        {probes.length === 0
          ? <p className={s.note}>No probes registered.</p>
          : probes.map(([name, value]) => (
            <div key={name} className={s.probe}>
              <Code size="sm">{name}</Code>
              <ValueView value={value} label={name} />
            </div>
          ))}
      </section>
    </div>
  );
}
