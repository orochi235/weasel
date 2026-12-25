import { useLabContext, useTrialClockHandle } from '@weasel-js/labkit';
import type { ConfigSchema } from '@weasel-js/labkit/config';
import { useContext, useEffect, useState } from 'react';
import type { ForgeIssue, IssuesAnswer } from '../../vite/issues/answer';
import { effectiveGlobals, GLOBALS_KEY } from '../globals';
import { GlobalDeclarationsContext, StoryGlobalsContext } from '../StoryGlobalsContext';
import { IssuesPanel } from './IssuesPanel';
import { fetchIssues, type IssueReport, newIssueUrl, reopenLink } from './tracker';
import { messageOf } from '../../messageOf';
import { heldPlayhead } from '../../timeline/playheadUrl';

/** What the panel shows of the dev server's answer: the issues, or a note in their place. */
type Listing = { issues: readonly ForgeIssue[]; more?: string } | { note: string };

const couldNot = (reason: string): Listing => ({ note: `Could not list issues: ${reason}` });

const listingOf = (answer: IssuesAnswer): Listing =>
  answer.issues
    ? { issues: answer.issues, ...(answer.more ? { more: answer.more } : {}) }
    : answer.unavailable ? { note: answer.unavailable } : couldNot(answer.error ?? 'no reason given');

const LISTING: Listing = { note: 'Listing issues…' };

const NO_KNOBS: Pick<ConfigSchema<unknown>, 'nodes'> = { nodes: {} };

/**
 * The Issues panel for one story, connected to the dev server at `base`: it lists the component's issues through
 * the server, and Report opens GitHub's new-issue page for the checkout's repository with a link reopening the trial
 * `trialId` as it stands. A report's draft belongs to that trial: another one starts afresh.
 */
export function TrackedIssues({
  base,
  storyId,
  trialId,
  component,
  marks = false,
}: {
  base: string;
  storyId: string;
  trialId: string;
  component: string;
  /** Whether the trial takes marks. */
  marks?: boolean;
}) {
  const lab = useLabContext();
  const labGlobals = useContext(StoryGlobalsContext);
  const declarations = useContext(GlobalDeclarationsContext);
  const clock = useTrialClockHandle(trialId);
  // The checkout a report names holds only for the latest request: an earlier answer, for this base and component or
  // not, may name a branch or commit since moved. The list shown is kept across a refresh of the same base and component.
  const asking = `${base}\n${component}`;
  const [asked, setAsked] = useState(0);
  const askAgain = () => setAsked((n) => n + 1);
  const [answered, setAnswered] = useState<{ asking: string; asked: number; answer: IssuesAnswer } | null>(null);
  const answer = answered?.asking === asking && answered.asked === asked ? answered.answer : null;
  const [failed, setFailed] = useState<{ asking: string; asked: number } | null>(null);
  const reading = answer === null && !(failed?.asking === asking && failed.asked === asked);
  const [listing, setListing] = useState<Listing>(LISTING);
  const [listedFor, setListedFor] = useState(asking);
  if (listedFor !== asking) {
    setListedFor(asking);
    setListing(LISTING);
  }
  useEffect(() => {
    const abort = new AbortController();
    const request = { asking: `${base}\n${component}`, asked };
    fetchIssues(base, component, abort.signal).then(
      (next) => {
        if (abort.signal.aborted) return;
        setAnswered({ ...request, answer: next });
        setListing(listingOf(next));
      },
      (err: unknown) => {
        if (abort.signal.aborted) return;
        setAnswered(null);
        setFailed(request);
        setListing(couldNot(messageOf(err)));
      },
    );
    return () => abort.abort();
  }, [base, component, asked]);

  // The checkout moves under an open panel (a commit, a branch switch), so it is asked again on coming back to the page.
  useEffect(() => {
    const again = () => {
      if (document.visibilityState === 'visible') setAsked((n) => n + 1);
    };
    window.addEventListener('focus', again);
    document.addEventListener('visibilitychange', again);
    return () => {
      window.removeEventListener('focus', again);
      document.removeEventListener('visibilitychange', again);
    };
  }, []);

  const report = (made: IssueReport): string | undefined => {
    if (!answer?.repo) return undefined;
    const trial = lab.trials.find((t) => t.id === trialId);
    const config = (trial?.config ?? null) as Record<string, unknown> | null;
    const schema = lab.instruments.find((instrument) => instrument.name === storyId)?.config as
      | ConfigSchema<unknown>
      | undefined;
    const globals = effectiveGlobals(labGlobals, config?.[GLOBALS_KEY], declarations);
    const page = `${location.origin}${location.pathname}${location.search}`;
    const link = reopenLink(page, storyId, schema ?? NO_KNOBS, config, globals, clock ? heldPlayhead(clock.clock) : null);
    const href = newIssueUrl(answer.repo, made, { link, branch: answer.branch, commit: answer.commit });
    // Not `noopener`, under which `open` answers null whether or not the tab opened: it is cut loose here instead.
    const tab = window.open(href, '_blank');
    if (!tab) return href;
    tab.opener = null;
    return undefined;
  };

  return (
    <IssuesPanel
      key={trialId}
      component={component}
      marks={marks}
      storyId={storyId}
      {...('issues' in listing
        ? { issues: listing.issues, ...(listing.more ? { moreHref: listing.more } : {}) }
        : { listNote: listing.note })}
      {...(answer?.repo ? { onReport: report } : reading ? { reportNote: 'Reading the checkout…' } : {})}
      onOpenReport={askAgain}
    />
  );
}
