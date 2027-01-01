import { surfaceTextEditor, type OpenSurfaceText, type SurfaceTextEditor } from '@weasel-js/routing';
import { sleep } from './replayWaits';
import type { RecordedText } from './recording';

/** How long a replay waits, in ms, for the editor an earlier event opens, and how often it looks. */
const OPEN_WAIT_MS = 500;
const LOOK_MS = 8;

/** The text events of one replay, written into the text editor serving `canvas`. */
export class ReplayText {
  /** The edit the recorded one of `recorded` is being written into, and the node it is on here, whose id differs where
   *  the replay made the node anew. */
  private into: { readonly recorded: string; readonly open: OpenSurfaceText } | null = null;
  /** The recorded node whose edit never opened here, which is not waited for again. */
  private missing: string | null = null;

  constructor(private readonly canvas: Element) {}

  /** Do what `rec` says: hold its content, in the edit the replayed input opened or else one of its node, or end. */
  async play(rec: RecordedText, signal: AbortSignal | undefined): Promise<void> {
    if (rec.end !== undefined) {
      const editor = surfaceTextEditor(this.canvas);
      // Replayed input that ended the edit itself may have opened the next one already.
      if (editor && this.into?.recorded === rec.node && editor.open()?.session === this.into.open.session) editor.end(rec.end);
      this.into = null;
      return;
    }
    const until = performance.now() + (this.missing === rec.node ? 0 : OPEN_WAIT_MS);
    while (!signal?.aborted) {
      const editor = surfaceTextEditor(this.canvas);
      if (editor && this.bind(editor, rec.node) && editor.write(rec.content)) {
        this.missing = null;
        return;
      }
      if (performance.now() >= until) break;
      await sleep(LOOK_MS, signal);
    }
    this.missing = rec.node;
  }

  /** Commit an edit the recording ended inside. */
  finish(): void {
    surfaceTextEditor(this.canvas)?.end('commit');
  }

  /** Whether `editor` has an edit open for the recorded edit of `node`, opening one where no replayed input did. */
  private bind(editor: SurfaceTextEditor, node: string): boolean {
    const { into } = this;
    const same = into?.recorded === node;
    let open = editor.open();
    // The edit written into so far, for the node it was for; or for a new node, any edit but that one.
    if (!open || (into && same !== (open.session === into.open.session))) {
      const here = same ? into.open.node : node;
      editor.start(here);
      open = editor.open();
      if (open?.node !== here) return false;
    }
    this.into = { recorded: node, open };
    return true;
  }
}
