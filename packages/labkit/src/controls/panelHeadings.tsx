import { getOwn } from '@weasel-js/registry';
import { slotShows } from '@weasel-js/ui/components/Field';
import type { Motif } from '@weasel-js/ui/components/MotifFrame';
import type { ReactNode } from 'react';
import { headingLeaf } from '../config/headingLeaf';
import { configValueAt } from '../config/path';
import type { LeafRenderer, ResolvedConfig, SectionSpec } from '../config/types';
import { BareControl } from './fields';
import { controlReadingAt } from './rowAuto';

/** What a lifted heading control reads and writes through. */
export interface LiftScope<TC extends Record<string, unknown>> {
  resolved: ResolvedConfig;
  renderers: Record<string, LeafRenderer> | undefined;
  config: TC;
  shown: TC;
  auto: ReadonlySet<string> | undefined;
  setConfig: (path: string, value: unknown) => void;
  draftConfig: ((path: string, value: unknown) => void) | undefined;
  cancelDraft?: (path: string) => void;
  visible: (path: string) => boolean;
  enabled: (path: string) => boolean;
  /** What is wrong with a value, by its path, as the panel's `errors`. */
  errors?: Readonly<Record<string, ReactNode>> | undefined;
  /** Paths whose rows are marked as changed. */
  changed?: ReadonlySet<string> | undefined;
}

/** The control a heading carries in its title row, lifted out of the rows
 *  beneath it — see `headingLeaf`. */
export function liftedControl<TC extends Record<string, unknown>>(
  heading: ReactNode,
  paths: readonly string[],
  scope: LiftScope<TC>,
) {
  const { resolved, renderers, shown, setConfig, draftConfig, cancelDraft, visible, enabled } =
    scope;
  const found = headingLeaf(resolved, heading, paths, renderers);
  if (!found) return { path: undefined, control: undefined };
  const { path, leaf } = found;
  if (!visible(path)) return { path, control: undefined };
  const error = scope.errors && getOwn(scope.errors, path);
  const invalid = slotShows(error);
  // The row it was lifted from would mark it changed and show its error, so the heading does.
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
          {...controlReadingAt(scope, path, leaf)}
          write={(value) => setConfig(path, value)}
          draft={draftConfig && ((value) => draftConfig(path, value))}
          cancel={cancelDraft && (() => cancelDraft(path))}
          name={typeof heading === 'string' ? heading : undefined}
          disabled={!enabled(path)}
          read={(p) => configValueAt(shown, p)}
        />
        {invalid && (
          <span className="lk-heading-control__error" role="alert">
            {error}
          </span>
        )}
      </span>
    ),
  };
}

/** What a group's heading carries: its lifted control, its reset button, or both. */
export function headingActions(control: ReactNode, reset: ReactNode): ReactNode {
  if (!control || !reset) return control ?? reset;
  return (
    <>
      {control}
      {reset}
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

/** How a section is keyed for folding: its label after a `#`, so a section and a group of the same name fold
 *  apart, with its group's path in front, so two groups may both have an `Advanced`: `#Advanced` at the root,
 *  `look#Advanced` in the group at `look`. */
export function sectionKey(section: SectionSpec): string {
  return `${section.at}#${section.label}`;
}
