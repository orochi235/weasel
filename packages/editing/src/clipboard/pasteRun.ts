/**
 * The cascade of a run of pastes of one copy. The copy itself never changes: each paste places it again, one
 * `getPasteOffset` step further on than the last paste that made something.
 */
import { createPart } from '@weasel-js/registry';
import type { WorldPoint } from '@weasel-js/routing';

type Offset = { dx: number; dy: number };

/** Where a run of pastes of one copy has got to. */
export interface PasteRun {
  /** What was copied: the run starts over when a paste is of something else. */
  readonly key: unknown;
  /** The steps taken so far, summed. */
  readonly offset: Offset;
  /** Where the last paste given a point landed, and the steps taken since. */
  readonly landing: { readonly at: WorldPoint; readonly since: Offset } | null;
}

/** Where the next paste of `key` goes after `run`, and the run once it has made something. `step` is the adapter's
 *  `getPasteOffset`. A paste with no point of its own that follows one with a point lands that point plus the
 *  steps since, as its drop point; the summed offset is passed as well, for an adapter that ignores drop points. */
export function nextPaste(
  run: PasteRun | null,
  key: unknown,
  step: Offset,
  dropPoint: WorldPoint | null | undefined,
): { offset: Offset; dropPoint?: WorldPoint; run: PasteRun } {
  const from = run?.key === key ? run : null;
  const offset = { dx: (from?.offset.dx ?? 0) + step.dx, dy: (from?.offset.dy ?? 0) + step.dy };
  if (dropPoint != null) {
    return { offset, dropPoint, run: { key, offset, landing: { at: dropPoint, since: { dx: 0, dy: 0 } } } };
  }
  const landing = from?.landing;
  if (!landing) return { offset, run: { key, offset, landing: null } };
  const since = { dx: landing.since.dx + step.dx, dy: landing.since.dy + step.dy };
  return {
    offset,
    dropPoint: { x: landing.at.x + since.dx, y: landing.at.y + since.dy },
    run: { key, offset, landing: { at: landing.at, since } },
  };
}

/** Where the run of pastes into one document is held. */
export interface PasteRunCell {
  run: PasteRun | null;
}

const runCellOf = createPart((_owner: object): PasteRunCell => ({ run: null }));

/** The run of pastes into `adapter`'s document, which every adapter answering the same `pasteRunOwner` shares, so
 *  the Paste command and Cmd+V, or two canvases over one scene, step on from each other's pastes. Only a paste that
 *  made something writes it; a drop neither reads nor writes it. */
export function pasteRunCell(adapter: { readonly pasteRunOwner?: object }): PasteRunCell {
  return runCellOf(adapter.pasteRunOwner ?? adapter);
}

/** What names a copy in a run of pastes, from its wire text (`buildWeaselClipboardText`'s): its nodes as JSON. An
 *  in-memory copy and the same copy read back from the system clipboard, plain or carried in an SVG, get one name. */
export function pasteKeyOfWireText(text: string): string {
  return JSON.stringify((JSON.parse(text) as { nodes: unknown }).nodes);
}
