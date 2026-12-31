import { useState, useSyncExternalStore, type CSSProperties } from 'react';
import { createHistory, createSwapOp, type History, type Journal } from '@weasel-js/history';
import { Disabled } from '@weasel-js/ui/components/Disabled';
import { HistoryList } from '@weasel-js/ui/components/HistoryList';
import { Field } from '@weasel-js/ui/components/Field';
import { InlineRange } from '@weasel-js/ui/components/InlineRange';
import { Button } from '@weasel-js/ui/components/Button';
import s from './HistoryDemo.module.css';

interface Chip {
  id: string;
  hue: number;
}

/** The chips, held immutably, so one kind of op covers every edit: swap the old list for a new one. */
function createBoard() {
  let nextId = 1;
  const mint = (hue: number): Chip => ({ id: `c${nextId++}`, hue: Math.round(hue) % 360 });
  let chips = [20, 140, 210, 300].map(mint);
  return {
    mint,
    chips: () => chips,
    swapOp: (after: Chip[], label: string, coalesceKey?: string) =>
      createSwapOp({ name: 'chips', label, before: chips, after, coalesceKey, emit: (next) => { chips = next; } }),
    history: createHistory(null, { coalesceWindowMs: 600 }),
  };
}

/** One stack's states, oldest first, with the redoable ones after the current. Picking one steps there. */
function Stack({ label, stack, base }: { label: string; stack: History | Journal; base: string }) {
  const { undo, redo } = stack.entries();
  const entries = [
    { id: 'base', label: base },
    ...[...undo, ...redo].map((e) => ({
      id: String(e.id),
      label: (
        <>
          <span>{e.label}</span>
          {e.pushes > 1 && <span className={s.pushes}>×{e.pushes}</span>}
        </>
      ),
    })),
  ];
  const jump = (to: number) => {
    for (let at = undo.length; at > to; at--) stack.undo();
    for (let at = undo.length; at < to; at++) stack.redo();
  };
  return (
    <section>
      <h3 className={s.stackTitle}>{label}</h3>
      <HistoryList aria-label={label} entries={entries} current={undo.length} onJump={jump} />
    </section>
  );
}

export function HistoryDemo() {
  const [{ mint, chips: read, swapOp, history }] = useState(createBoard);
  const [journal, setJournal] = useState<Journal | null>(null);
  const [selected, setSelected] = useState<string | null>('c1');
  // An open session takes every edit and every undo.
  const active = journal ?? history;
  useSyncExternalStore(active.subscribe, active.getVersion);

  const chips = read();
  const chip = chips.find((c) => c.id === selected);
  const edit = (next: Chip[], label: string, coalesceKey?: string) => active.applyOps([swapOp(next, label, coalesceKey)], label);

  const add = () => {
    const c = mint((chips.at(-1)?.hue ?? 0) + 137.5);
    edit([...chips, c], `Add ${c.id}`);
    setSelected(c.id);
  };
  const remove = () => {
    if (chip) edit(chips.filter((c) => c !== chip), `Remove ${chip.id}`);
  };
  const recolor = (hue: number) => {
    if (chip) edit(chips.map((c) => (c === chip ? { ...c, hue } : c)), `Recolor ${chip.id}`, `hue:${chip.id}`);
  };

  return (
    <div className={s.demo}>
      <div className={s.chips}>
        {chips.map((c) => (
          <button
            key={c.id}
            type="button"
            className={c.id === selected ? `${s.chip} ${s.selected}` : s.chip}
            aria-current={c.id === selected ? 'true' : undefined}
            style={{ '--hue': c.hue } as CSSProperties}
            onClick={() => setSelected(c.id)}
          >
            {c.id}
          </button>
        ))}
      </div>

      <div className={s.controls}>
        <Button onClick={add}>Add</Button>
        <Button onClick={remove} disabled={!chip}>Remove</Button>
        <Field orientation="row" className="ckd-field" label="hue" output={<span className={s.readout}>{chip ? chip.hue : ''}</span>}>
          <InlineRange
            min={0}
            max={359}
            value={chip?.hue ?? 0}
            disabled={!chip}
            onChange={(e) => recolor(Number(e.currentTarget.value))}
            onPointerUp={() => active.seal()}
          />
        </Field>
        <span className={s.sep} />
        <Button onClick={() => active.undo()} disabled={!active.canUndo()}>Undo</Button>
        <Button onClick={() => active.redo()} disabled={!active.canRedo()}>Redo</Button>
      </div>

      <div className={s.controls}>
        {journal ? (
          <>
            <Button onClick={() => { journal.commit(); setJournal(null); }}>Commit session</Button>
            <Button onClick={() => { journal.cancel(); setJournal(null); }}>Discard session</Button>
            <span className={s.hint}>Undo and redo now step inside the session.</span>
          </>
        ) : (
          <Button onClick={() => setJournal(history.beginJournal({ label: 'Edit session' }))}>Begin edit session</Button>
        )}
      </div>

      <div className={s.stacks}>
        <Disabled when={journal !== null} reason="The session holds undo until it ends">
          <Stack label="history" stack={history} base="Initial" />
        </Disabled>
        {journal && <Stack label="session" stack={journal} base="Session start" />}
      </div>
    </div>
  );
}
