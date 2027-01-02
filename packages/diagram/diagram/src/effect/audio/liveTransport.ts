/** A live audio runner's transport: play, pause, and reset. */
import type { LiveCore } from './liveCore';
import { startGraph } from './liveSync';
import { EMPTY_PLAN } from './plan';

/** Unlocks the engine, then starts the graph, unless a `pause`, `reset` or later `play` came first. */
export async function play(core: LiveCore): Promise<void> {
  if (core.disposed) return;
  const newest = core.transport.take();
  const current = () => !core.disposed && newest();
  try {
    await core.engine.unlock();
  } catch (err) {
    if (current()) throw err;
    return;
  }
  if (!current()) return;
  const { book } = core;
  const stale = book.startFailed.size > 0;
  for (const id of book.startFailed) book.broken.delete(id);
  book.startFailed.clear();
  const failure = startGraph(book);
  if (stale || book.startFailed.size > 0) core.sync(core.plan);
  // A subscriber told of the errors that sync published may have paused or reset already.
  if (!current()) return;
  core.set({ playing: true });
  if (failure !== undefined) throw failure.error;
}

export function pause(core: LiveCore): void {
  if (core.disposed) return;
  core.transport.drop();
  try {
    core.book.graph.stop();
  } finally {
    // A stop hook that throws does so once the graph has stopped.
    core.set({ playing: false });
  }
}

/** A fresh graph holding the current plan, not playing: files start again from 0. */
export function reset(core: LiveCore): void {
  if (core.disposed) return;
  const { book } = core;
  core.transport.drop();
  // A dispose hook that throws does so once the graph is torn down: the reset goes on, and its error is thrown after.
  let failed: { error: unknown } | undefined;
  try {
    book.graph.dispose();
  } catch (error) {
    failed = { error };
  }
  book.graph = core.engine.graph(core.bus);
  book.broken.clear();
  book.startFailed.clear();
  core.previews.restart();
  // The fresh run and the stop go out in one notification, the reset's last write.
  core.sync(EMPTY_PLAN, { fresh: true, playing: false });
  if (failed) throw failed.error;
}
