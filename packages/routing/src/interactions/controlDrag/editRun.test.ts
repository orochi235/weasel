import { describe, expect, it, vi } from 'vitest';
import { createControlEdits } from '@weasel-js/ui-input';
import type { InvocationCtx } from '../actions/invoker';
import { editRun, type EditRunOptions } from './editRun';

const ctx = { modifiers: { alt: false, ctrl: false, meta: false, shift: false } } as InvocationCtx;
const at = (x: number) => ({ x, y: 0 });

/** A control at 4.2 whose drag places the whole number under the pointer, at 10 px to the unit. */
function dragged(opts?: EditRunOptions<number>, refuses = () => false) {
  let value = 4.2;
  const log: unknown[] = [];
  const edits = createControlEdits<number>({
    value: () => value,
    callbacks: () => ({
      onInput: (v) => { log.push(['input', v]); value = v; },
      onChange: (v) => { log.push(['change', v]); value = v; },
      onCancel: () => { log.push(['cancel']); },
    }),
    refuses, redraw: () => {},
  });
  const edit = edits.begin()!;
  const run = editRun(edit, (p) => (p.x < 0 ? null : Math.round(p.x / 10)), opts);
  const release = (x: number, moved: boolean) => run.end('commit', { at: at(x), moved, ctx }, 'release');
  return { log, edits, run, release };
}

describe('editRun', () => {
  it('commits nothing for a press released where it landed, though the point rounds to another value', () => {
    const { log, release, edits } = dragged();
    release(42, false);
    expect(log).toEqual([]);
    expect(edits.active).toBe(false);
  });

  it('places the release point where no move reached it', () => {
    const { log, run, release } = dragged();
    run.move(at(60), ctx);
    release(80, true);
    expect(log).toEqual([['input', 6], ['input', 8], ['change', 8]]);
  });

  it('commits the last place it had where the release has none', () => {
    const { log, run, release } = dragged();
    run.move(at(60), ctx);
    run.move(at(-5), ctx);
    release(-9, true);
    expect(log).toEqual([['input', 6], ['change', 6]]);
  });

  it('previews what the press placed, and commits it unmoved', () => {
    const { log, release } = dragged({ pressed: 7 });
    expect(log).toEqual([['input', 7]]);
    release(70, false);
    expect(log).toEqual([['input', 7], ['change', 7]]);
  });

  it('commits what `released` answers over the place under the release, moved or not', () => {
    const released = vi.fn(() => 0);
    const { log, run, release } = dragged({ released });
    run.move(at(60), ctx);
    release(60, false);
    expect(released).toHaveBeenCalledWith({ at: at(60), moved: false, ctx });
    expect(log.at(-1)).toEqual(['change', 0]);
  });

  it('puts back its start on a cancel, or what `restore` answers', () => {
    const plain = dragged();
    plain.run.move(at(60), ctx);
    plain.run.end('cancel', undefined, 'lost');
    expect(plain.log.slice(1)).toEqual([['input', 4.2], ['cancel']]);
    const other = dragged({ restore: () => 3 });
    other.run.move(at(60), ctx);
    other.run.end('cancel', undefined, 'lost');
    expect(other.log.slice(1)).toEqual([['input', 3], ['cancel']]);
    const none = dragged({ restore: () => null });
    none.run.move(at(60), ctx);
    none.run.end('cancel', undefined, 'lost');
    expect(none.log.slice(1)).toEqual([['input', 4.2], ['cancel']]);
  });

  it('is live while its edit is open and its own rule holds', () => {
    let shown = true;
    const { run, edits } = dragged({ live: () => shown });
    expect(run.live!()).toBe(true);
    shown = false;
    expect(run.live!()).toBe(false);
    shown = true;
    edits.end();
    expect(run.live!()).toBe(false);
  });

  it('says it is over once, ahead of what its ending sends', () => {
    const order: string[] = [];
    const { run, log } = dragged({ over: () => { order.push(`over after ${log.length}`); } });
    run.move(at(60), ctx);
    run.end('cancel', undefined, 'lost');
    expect(order).toEqual(['over after 1']);
  });
});
