import { isDev } from '@weasel-js/react';
import { useMemo, useState } from 'react';
import { labAnnotationTools } from '../annotations/toolMap';
import { labContributions } from '../chrome/LabChrome';
import type { LabContribution } from '../chrome/labTypes';
import type { InstrumentList } from '../instrument/types';
import { LOUPE_FULL, type LoupePreset } from '../loupe/presets';
import type { TrialTool } from '../tools/types';

/** The lab's chrome, as its regions and its options palette read it. */
export interface LabChromeAll {
  /** Every tool the rail carries: the annotation tools while the lab shows marks, then the lab's own. */
  tools: readonly TrialTool[];
  /** Every contribution, the tools' palette items among them. */
  all: LabContribution[];
  hasFooter: boolean;
}

/** What {@link useLabChromeAll} merges. */
export interface LabChromeAllOptions {
  instruments: InstrumentList;
  /** Whether the lab shows marks, and so carries the annotation tools. */
  marks: boolean;
  tools: readonly TrialTool[] | undefined;
  labChrome: readonly LabContribution[] | undefined;
  /** The loupe preset to mount, or none. Default `LOUPE_FULL`. */
  loupe?: LoupePreset | false;
}

/**
 * The lab's own chrome with its tools. Tools and lab contributions share one id namespace, so they merge once here —
 * before any region renders — and a collision throws rather than one of them silently losing. Declaring
 * `annotations` on any instrument puts the drawing tools in the rail while the lab shows marks: one tool is armed
 * across every trial.
 */
export function useLabChromeAll({
  instruments,
  marks,
  tools,
  labChrome,
  loupe = LOUPE_FULL,
}: LabChromeAllOptions): LabChromeAll {
  // Per lab, so the ids it warned about go with it.
  const [warned] = useState(() => new Set<string>());
  return useMemo(() => {
    const allTools = [...(marks ? labAnnotationTools(instruments) : []), ...(tools ?? [])];
    const all = labContributions(allTools, withLoupe(labChrome, loupe, warned));
    return {
      tools: allTools,
      all,
      hasFooter: all.some((c) => c.region === 'footer'),
    };
  }, [instruments, marks, tools, labChrome, loupe, warned]);
}

/** Dev only, once per id and lab: the memo above recomputes whenever its inputs change. */
function warnDropped(id: string, warned: Set<string>): void {
  if (!isDev() || warned.has(id)) return;
  warned.add(id);
  console.warn(
    `[labkit] <Lab> mounts its loupe from \`loupe\`, so the "${id}" in \`labChrome\` is dropped`,
  );
}

/** `labChrome` with `loupe` mounted over the body, in place of any overlay of its id or the full loupe's. A
 *  contribution of that id in another region is no loupe, so it stays, and collides with the loupe's. */
function withLoupe(
  labChrome: readonly LabContribution[] | undefined,
  loupe: LoupePreset | false,
  warned: Set<string>,
): readonly LabContribution[] | undefined {
  if (!loupe) return labChrome;
  const taken = new Set([LOUPE_FULL.id, loupe.id]);
  const rest: LabContribution[] = [];
  for (const c of labChrome ?? []) {
    if (c.region !== 'overlay' || !taken.has(c.id)) rest.push(c);
    else warnDropped(c.id, warned);
  }
  return [...rest, { id: loupe.id, region: 'overlay', render: () => loupe.mount() }];
}
