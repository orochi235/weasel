import { useId, useMemo } from 'react';
import type { PrefLeaf } from '@weasel-js/prefs';
import type { PrefsFormLayer, PrefsFormScope } from '@weasel-js/prefs/react';
import { useLatest } from '@weasel-js/react';
import type { NoteGo } from '../row/RowNote';
import { rowNoteAt, type RowNoteModel } from '../row/rowNotes';
import type { DataAttrs } from '../schemaReads/hidden';
import '../place.css';

/** What a form is given to edit one scope, one layer, or both. */
export interface PrefPlaceProps {
  /** The scope the form edits, as `usePrefsState`'s `form` gives it: each row then says whether its value is the option's
   *  own, where it comes from, and which options below hold another. Below the shared value, a leaf the scope's selector
   *  does not split is left out. */
  scope?: PrefsFormScope;
  /** Goes to another option of the scope's selector, `undefined` for the shared value: a name in a row's note was pressed.
   *  Left out, the names are plain text. */
  onScopeChange?: (option: string | undefined) => void;
  /** The layer the form edits, as `usePrefsState`'s `form` gives it: each row then says which layer its value comes from,
   *  and one the layer can't be written for is disabled, with the reason. A leaf the layer may not hold is left out. */
  layer?: PrefsFormLayer;
  /** Goes to another layer, by its name: the name of a nearer one, whose value is in force or which locks the row, was
   *  pressed. Left out, that name is plain text. */
  onLayerChange?: (name: string) => void;
}

/** What the rows of a form bound to a scope or a layer read to say so. */
export interface FormNotes {
  /** What the row of the leaf `pref`, whose value lives at `path` and is shown as `value`, says. */
  at: (path: string, pref: PrefLeaf, value: unknown) => RowNoteModel;
  /** Where the names in the note of the row at `path` go. */
  goFrom: (path: string) => NoteGo;
  /** The `id` of the note of the row at `path`, unique to this form. */
  idOf: (path: string) => string;
  /** Whether a row offers its reset: a form held as a whole has none to offer. */
  offersReset: boolean;
}

/** The notes of a form's rows, or `undefined` for a form bound to neither a scope nor a layer, whose rows then draw as they
 *  always did. `onLeave` hears the path of the row a name was pressed in, before the form goes anywhere. */
export function useFormNotes({ scope, layer, onScopeChange, onLayerChange }: PrefPlaceProps, onLeave: (path: string) => void, offersReset: boolean): FormNotes | undefined {
  const formId = useId();
  const latest = useLatest({ onScopeChange, onLayerChange, onLeave });
  const goesToScope = onScopeChange !== undefined;
  const goesToLayer = onLayerChange !== undefined;
  return useMemo(() => {
    if (!scope && !layer) return undefined;
    return {
      at: (path, pref, value) => rowNoteAt(scope, layer, path, pref, value),
      goFrom: (path) => (to) => {
        if (!('layer' in to ? goesToLayer : goesToScope)) return undefined;
        return () => {
          latest.current.onLeave(path);
          if ('layer' in to) latest.current.onLayerChange?.(to.layer);
          else latest.current.onScopeChange?.(to.option);
        };
      },
      idOf: (path) => `${formId}note-${path}`,
      offersReset,
    };
  }, [scope, layer, goesToScope, goesToLayer, formId, latest, offersReset]);
}

/** Whether a value is set at the form's own place, and whether another is used in its stead, for the element a form draws for
 *  it. */
export function placeAttrs(note: RowNoteModel | undefined): DataAttrs {
  if (note?.own === undefined) return {};
  return { [note.own ? 'data-pref-own' : 'data-pref-inherited']: '', ...(note.unused ? { 'data-pref-unused': '' } : {}) };
}
