/**
 * What the overlay holds, as a node takes it — what a commit writes, and what
 * each keystroke or restyle reports as a draft — and handing it to the host:
 * a draft when it changed, a commit through the host's options.
 */
import { deepEqual } from '@weasel-js/registry';
import { hasStyledRun, runsToPlainText, type StyledRun, type TextStyle } from '@weasel-js/text';
import { domToRuns, type OverlayRunBase } from '../domText/domRuns';
import { seedOverlay, type CaretHolder } from './overlaySeed';
import type { TextEditCommit, TextEditDraft, TextEditWriters, UseTextEditOptions } from '../textEditTypes';

/**
 * `read` — the overlay's runs as `domToRuns` gives them — less its caret
 * holder, as text, with the runs when they are in play: the node had some, or
 * the edit produced styling. A plain-text edit of a plain-text node is text alone.
 * `style`, the node style the edit rewrote, rides along where there is one.
 */
export function overlayDraft(
  read: StyledRun[],
  holder: CaretHolder | null,
  priorRuns: readonly StyledRun[] | undefined,
  style: TextStyle | null = null,
): TextEditCommit {
  const runs = holder?.trim(read) ?? read;
  const inPlay = (priorRuns != null && priorRuns.length > 0) || hasStyledRun(runs);
  // Read from the DOM, not `innerText`: a browser applies `text-transform`
  // to what that reports, and a break stand-in reads back as its `\n`.
  const text = runsToPlainText(runs);
  return { text, ...(inPlay ? { runs } : {}), ...(style ? { style } : {}) };
}

/** The writers other than `setText`, which decide what of an edit beside its text a commit saves. */
export interface EditSavers extends Pick<UseTextEditOptions, 'setRuns' | 'setStyle' | 'onChange'> {
  /** The node edited holds plain text, so nothing beside it is saved. */
  plain?: boolean;
}

/** Whether `opts` say `id`'s text is plain. */
export const isPlainText = (opts: Pick<UseTextEditOptions, 'isPlain'>, id: string): boolean => opts.isPlain?.(id) === true;

/** What saves an edit of `id` through `opts`. */
export const saversFor = (
  opts: Pick<UseTextEditOptions, 'setRuns' | 'setStyle' | 'onChange' | 'isPlain'>, id: string,
): EditSavers => ({ ...opts, plain: isPlainText(opts, id) });

/** The runs an edit of `id` opens on: none for plain text. */
export const openingRuns = (opts: Pick<UseTextEditOptions, 'getRuns' | 'isPlain'>, id: string): readonly StyledRun[] | undefined =>
  (isPlainText(opts, id) ? undefined : opts.getRuns?.(id));

/** Which parts of an edit beside its text `opts` can save. */
export function savedBy(opts: EditSavers): { runs: boolean; style: boolean } {
  if (opts.plain === true) return { runs: false, style: false };
  const whole = opts.onChange !== undefined;
  return { runs: whole || opts.setRuns !== undefined, style: whole || opts.setStyle !== undefined };
}

/** `edit` less what `opts` cannot save: what a commit through them writes. */
function savedEdit(opts: EditSavers, { text, runs, style }: TextEditCommit): TextEditCommit {
  const saved = savedBy(opts);
  return { text, ...(runs && saved.runs ? { runs } : {}), ...(style && saved.style ? { style } : {}) };
}

/** Whether `draft` differs from the one `sent` holds as JSON, taking it as the one sent when it does. */
export function draftChanged(sent: { current: string | null }, draft: TextEditDraft): boolean {
  const json = JSON.stringify(draft);
  if (json === sent.current) return false;
  sent.current = json;
  return true;
}

/** Write a finished edit, as `EditDraft.finished` answers it, through `opts`: its `onChange` where there is one, else each setter it has. */
export function writeEdit(
  opts: TextEditWriters & EditSavers,
  id: string,
  edit: TextEditCommit,
): void {
  if (opts.onChange !== undefined) return opts.onChange(id, edit);
  if (edit.style) opts.setStyle?.(id, edit.style);
  opts.setText(id, edit.text);
  if (edit.runs) opts.setRuns?.(id, edit.runs);
}

/** One edit's draft, from the overlay as it was seeded: what it reads back as, and what it has sent. */
export interface EditDraft {
  /** The overlay's caret holder. */
  readonly holder: CaretHolder;
  /** What committing the overlay through `opts` would write, with `style` riding along, when it differs from the last
   *  draft sent; `null` when not. */
  changed(overlay: HTMLElement, style: TextStyle | null, opts: EditSavers): TextEditDraft | null;
  /** What committing the overlay through `opts` writes, or `null` when the edit changed nothing they save. */
  finished(overlay: HTMLElement, style: TextStyle | null, opts: EditSavers): TextEditCommit | null;
}

/** Seed `overlay` with a node's `text` and `runs`, and open its draft. */
export function seedDraft(
  overlay: HTMLElement,
  text: string,
  runs: readonly StyledRun[] | undefined,
  base: OverlayRunBase,
): EditDraft {
  const holder = seedOverlay(overlay, text, runs, base);
  // What the overlay read back as when the edit opened, before any input.
  const opened = overlayDraft(domToRuns(overlay), holder, runs);
  const sent: { current: string | null } = { current: null };
  return {
    holder,
    changed(el, style, opts) {
      const draft = savedEdit(opts, overlayDraft(domToRuns(el), holder, runs, style));
      sent.current ??= JSON.stringify(savedEdit(opts, opened));
      return draftChanged(sent, draft) ? draft : null;
    },
    finished(el, style, opts) {
      const edit = savedEdit(opts, overlayDraft(domToRuns(el), holder, runs, style));
      return deepEqual(edit, savedEdit(opts, opened)) ? null : edit;
    },
  };
}
