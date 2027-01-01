import type { ReactNode } from 'react';
import { isPrefLeaf, prefHeadingKey, type PrefGroup, type PrefLeaf } from '@weasel-js/prefs';
import { getOwn } from '@weasel-js/registry';
import { leafRendererOf } from '../../PrefsSource/rendererOf';
import { HiddenBadge, marksHidden } from '../schemaReads/hidden';
import { offTitle } from './offTitle';
import { prefRenderContext, renderPrefControl, shownLeaf, type WalkCtx } from '../row/PrefsRow';
import { groupReset } from '../row/reset';
import { selectionAttrs } from '../schemaReads/selection';
import { splitMarks } from '../split/SplitRow';
import { Described, noteText } from '../row/RowNote';
import { placeAttrs } from '../form/useFormNotes';
import { BareRow } from '../../Properties/rowParts/rowError';
import s from '../Prefs.module.css';

type Entry = [key: string, child: PrefLeaf | PrefGroup];

/** What a group's heading draws beside its name, and the children left to draw under it. */
export interface GroupHeading {
  /** The group is disabled. A frame dims its own title for it; a plain heading draws `name`. */
  off: boolean;
  /** The group's name, dimmed while the group is disabled. */
  name: ReactNode;
  /** The class a heading takes while it holds `control`. */
  className: string | undefined;
  /** The control of the leaf marked `heading`, named for the group, and the group's reset where it says
   *  `resettable`. */
  control: ReactNode;
  entries: Entry[];
}

/** Whether the group at `path` is disabled, which dims its name wherever it is drawn. */
export const groupOff = (ctx: WalkCtx, path: string): boolean => ctx.disabled?.has(path) === true;

/**
 * The leaf of `group` marked `heading`, lifted out of its rows into the
 * heading. It stays a row where the form has its own renderer for it,
 * whose control the form knows nothing of the size of, and where the surface
 * draws its own leaves.
 */
export function groupHeading(ctx: WalkCtx, group: PrefGroup, path: string): GroupHeading {
  const entries = Object.entries(group.children);
  const off = groupOff(ctx, path);
  const name = offTitle(group.name, off);
  const key = prefHeadingKey(group);
  const leaf = key === undefined ? undefined : getOwn(group.children, key);
  const reset = groupReset(ctx, group, path);
  const own = key === undefined ? '' : path === '' ? key : `${path}.${key}`;
  if (group.name === '' || key === undefined || leaf === undefined || !isPrefLeaf(leaf) || ctx.leaves) {
    return { off, name, className: undefined, control: reset, entries };
  }
  const shown = shownLeaf(ctx, leaf, own);
  const place = shown?.at === undefined ? { path: own } : { path: shown.at, rowPath: own };
  if (!shown || leafRendererOf(ctx.renderers, place, shown.pref.kind)) return { off, name, className: undefined, control: reset, entries };
  const { renderCtx } = prefRenderContext(ctx, own, { ...shown.pref, name: group.name }, shown.at);
  const error = ctx.errors?.get(renderCtx.path);
  const changed = ctx.changed?.has(renderCtx.path);
  const control = <BareRow inline error={error}>{renderPrefControl(renderCtx, ctx.renderers)}</BareRow>;
  const note = ctx.notes?.at(renderCtx.path, shown.pref, renderCtx.value);
  return {
    off,
    name,
    className: s.headed,
    control: (
      <span className={s.headingControl} {...selectionAttrs(own, ctx, true)} {...placeAttrs(note)} title={note && noteText(note) !== '' ? noteText(note) : undefined}>
        {changed && !note?.own && <span className={s.headingChanged} aria-hidden="true" />}
        {note ? <Described text={note.text} within="[data-pref-leaf]">{control}</Described> : control}
        {splitMarks(ctx.split, renderCtx, shown.at !== undefined)}
        {marksHidden(ctx.hidden, own) && <HiddenBadge />}
        {reset}
      </span>
    ),
    entries: entries.filter(([k]) => k !== key),
  };
}
