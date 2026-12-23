import { getOwn } from '@weasel-js/registry';
import { slotShows } from '@weasel-js/ui/components/Field';
import type { Motif } from '@weasel-js/ui/components/MotifFrame';
import type { ReactNode } from 'react';
import { headingLeaf } from '../config/headingLeaf';
import { configValueAt } from '../config/path';
import type { LeafRenderer, SectionSpec } from '../config/types';
import { type BareSource, bareStateAt } from './bareState';
import { BareControl } from './fields';

/** What a lifted heading control reads and writes through. */
export interface LiftScope extends BareSource {
  renderers: Record<string, LeafRenderer> | undefined;
  draftConfig: ((path: string, value: unknown) => void) | undefined;
  cancelDraft?: (path: string) => void;
  visible: (path: string) => boolean;
  /** What is wrong with a value, by its path, as the panel's `errors`. */
  errors?: Readonly<Record<string, ReactNode>> | undefined;
  /** Paths whose rows are marked as changed. */
  changed?: ReadonlySet<string> | undefined;
}

/** The control a heading carries in its title row, lifted out of the rows
 *  beneath it — see `headingLeaf`. */
export function liftedControl(heading: ReactNode, paths: readonly string[], scope: LiftScope) {
  const { resolved, renderers, shown, setConfig, draftConfig, cancelDraft, visible } = scope;
  const found = headingLeaf(resolved, heading, paths, renderers);
  if (!found) return { path: undefined, control: undefined };
  const { path, leaf } = found;
  if (!visible(path)) return { path, control: undefined };
  const error = scope.errors && getOwn(scope.errors, path);
  const invalid = slotShows(error);
  const { reset, ...state } = bareStateAt(scope, path, leaf);
  // The row it was lifted from would mark it changed, show its error, and reset it, so the heading does.
  return {
    path,
    control: (
      <span
        className="lk-heading-control"
        data-changed={scope.changed?.has(path) === true ? '' : undefined}
        data-invalid={invalid ? '' : undefined}
      >
        <BareControl
          leaf={leaf}
          {...state}
          write={(value) => setConfig(path, value)}
          draft={draftConfig && ((value) => draftConfig(path, value))}
          cancel={cancelDraft && (() => cancelDraft(path))}
          name={typeof heading === 'string' ? heading : undefined}
          read={(p) => configValueAt(shown, p)}
        />
        {reset}
        {invalid && (
          <span className="lk-heading-control__error" role="alert">
            {error}
          </span>
        )}
      </span>
    ),
  };
}

/** What a heading carries: its lifted control, and its reset buttons. */
export function headingActions(control: ReactNode, resets: readonly ReactNode[]): ReactNode {
  if (!control || resets.length === 0) return control ?? (resets.length > 0 ? resets : undefined);
  return (
    <>
      {control}
      {resets}
    </>
  );
}

/** What a section says of its own frame: its title, its class, and its motif, else the panel's. */
export function sectionFrame(
  section: SectionSpec,
  motif: Motif | undefined,
): { title: string; className?: string; motif?: Motif } {
  return { title: section.label, className: section.className, motif: section.motif ?? motif };
}

/** A path or a label as a fold key holds it, with no `#` of its own, so the one `#` in a key is a section's. */
const keyPart = (name: string): string => name.replaceAll('%', '%25').replaceAll('#', '%23');

/** How the group at `path` is keyed for folding. */
export const groupKey = (path: string): string => keyPart(path);

/** How a section is keyed for folding: its label after a `#`, so a section and a group of the same name fold
 *  apart, with its group's path in front, so two groups may both have an `Advanced`: `#Advanced` at the root,
 *  `look#Advanced` in the group at `look`. */
export function sectionKey(section: SectionSpec): string {
  return `${keyPart(section.at)}#${keyPart(section.label)}`;
}
