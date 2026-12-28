import { breadcrumb } from '../breadcrumb';
import { useAnswersVersion, useLabContext } from '@weasel-js/labkit';
import { Dialog } from '@weasel-js/ui/components/Dialog';
import { useContext, useEffect, useMemo, useState } from 'react';
import { LibrariesContext } from '../../story/library';
import type { IndexEntry } from '../../story/types';
import { storyDossier } from './dossier';
import { StoryDossier } from './StoryDossier';

export interface StoryInfoDialogProps {
  /** Every entry a trial can show: the stories and their components' index pages. */
  index: readonly IndexEntry[];
  /** Whether a story's frame has reported its schema — `StoryRegistry.isReady`. */
  isReady: (id: string) => boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Get Info for the focused trial's story. Mount inside `<Lab>`: it reads the
 * lab's context, and renders nothing until it is opened. Opened on a trial
 * showing no entry of `index`, it closes again at once.
 */
export function StoryInfoDialog({ index, isReady, open, onOpenChange }: StoryInfoDialogProps) {
  const { focusedTrialId, trials, instruments } = useLabContext();
  const libraries = useContext(LibrariesContext);
  const trial = trials.find((record) => record.id === focusedTrialId);
  const entry = trial ? index.find((candidate) => candidate.id === trial.instrumentName) : undefined;
  const closeEmpty = open && !entry;
  useEffect(() => {
    if (closeEmpty) onOpenChange(false);
  }, [closeEmpty, onOpenChange]);
  const instrument = entry ? instruments.find((candidate) => candidate.name === entry.id) : undefined;
  const ready = entry ? isReady(entry.id) : false;
  const config = trial?.config;
  const auto = trial?.auto;
  const trialId = trial?.id;
  // Closed, it neither subscribes to the trial's answers nor resolves the schema: no one reads the result.
  const version = useAnswersVersion(open ? instrument?.answers : undefined, open ? (trialId ?? null) : null);
  // Held beside the dossier, so the trial's answers moving under the same config makes a new one.
  const { dossier: live } = useMemo(
    () => ({
      version,
      dossier: open && entry ? storyDossier({ entry, libraries, instrument, config, trialId, auto, ready }) : undefined,
    }),
    [open, entry, libraries, instrument, config, trialId, version, auto, ready],
  );
  // The last one shown stays while the dialog animates out.
  const [last, setLast] = useState(live);
  if (live && live !== last) setLast(live);
  const dossier = live ?? last;
  if (!dossier) return null;
  return (
    <Dialog
      open={open && entry !== undefined}
      onOpenChange={onOpenChange}
      title={breadcrumb(dossier)}
      className="fg-info-dialog"
    >
      <StoryDossier dossier={dossier} />
    </Dialog>
  );
}
