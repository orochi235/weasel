import { prefCanAuto } from '@weasel-js/prefs';
import {
  numberText,
  summarizeAuto,
  summarizeLeaf,
  summarizeValue,
} from '@weasel-js/ui/components/Prefs';
import { PropertyAutoReadout, RowScope } from '@weasel-js/ui/components/Properties';
import type { ReactNode } from 'react';
import { autoQuotes } from '../config/autoConfig';
import type { InDialogOptions, LeafRenderer } from '../config/types';
import { DraftDialogRow } from './DraftDialogRow';
import { draftLeafContext } from './draftContext';

export type { InDialogOptions };

export { numberText, summarizeAuto, summarizeLeaf, summarizeValue };

/** What an auto row reads out beside its control: the word, with `value` quoted after it where one is given. */
export const autoReadout = (value: string | undefined): ReactNode =>
  value === undefined ? 'auto' : <PropertyAutoReadout value={value} />;

/**
 * Moves a control into a modal: the row becomes a button showing a summary of
 * the value, and the button opens a dialog whose body is `body`, handed the
 * same context a row renderer gets. For a leaf whose editor will never fit a
 * sidebar row. The body edits a draft, which Done writes — through
 * `opts.commit` when given — and Cancel or Escape drops. The body writes each
 * edit into the draft as it is made: a write after the dialog closes, such as
 * one from an unmount cleanup, is dropped.
 */
export function inDialog(body: LeafRenderer, opts: InDialogOptions = {}): LeafRenderer {
  return (ctx) => {
    const { pref, value, auto, setAuto } = ctx;
    const summary = opts.summary ?? ((v: unknown) => summarizeLeaf(pref, v));
    const pinned = !prefCanAuto(pref);
    return (
      <RowScope
        auto={auto}
        onAutoChange={pinned ? undefined : setAuto}
        changed={ctx.changed}
        error={ctx.error}
      >
        <DraftDialogRow
          label={pref.name}
          description={pref.description}
          summary={summary(value)}
          title={opts.title}
          disabled={ctx.disabled}
          readout={
            auto
              ? autoReadout(autoQuotes(pref) ? summarizeAuto(value, pref) : undefined)
              : undefined
          }
          value={value}
          setValue={ctx.setValue}
          commit={opts.commit}
          auto={auto}
          setAuto={pinned ? undefined : setAuto}
        >
          {(draft, setDraft, update, drafted) =>
            // Every way the body writes goes to the draft, from the draft, its source included: a write past it
            // would land at once and survive Cancel. Its auto choice and its reset are drafted too; Done alone
            // writes them.
            body(
              draftLeafContext(ctx, {
                value: draft,
                setValue: setDraft,
                update,
                auto: drafted.auto,
                setAuto: pinned ? undefined : drafted.setAuto,
              }),
            )
          }
        </DraftDialogRow>
      </RowScope>
    );
  };
}
