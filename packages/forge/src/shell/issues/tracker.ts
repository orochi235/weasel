import type { ConfigSchema } from '@weasel-js/labkit/config';
import type { StoryGlobals } from '../../protocol/messages';
import { formatRoute, knobsToParams, pinParams } from '../../route/url';
import { ISSUES_PATH, type IssueRepo, type IssuesAnswer, issueLabel } from '../../vite/issues/answer';
import { maxOf } from '@weasel-js/geom';

/** What the Report form hands its host. */
export interface IssueReport {
  /** The component the report is about, as the panel names it. */
  component: string;
  /** The story the report was made from. */
  storyId: string;
  title: string;
  body: string;
}

/** Asks the dev server at `base` for `component`'s open issues and the checkout they are filed from. */
export async function fetchIssues(base: string, component: string, signal?: AbortSignal): Promise<IssuesAnswer> {
  const res = await fetch(`${base}${ISSUES_PATH}?${new URLSearchParams({ component })}`, signal ? { signal } : {});
  const type = res.headers.get('Content-Type') ?? '';
  if (!type.includes('application/json')) throw new Error(`The dev server answered ${res.status} with no issues.`);
  return (await res.json()) as IssuesAnswer;
}

/** A workshop URL reopening `story` at `config`'s knobs, with every global in `globals` pinned on its trial. */
export function reopenLink(
  page: string,
  story: string,
  schema: Pick<ConfigSchema<unknown>, 'nodes'>,
  config: unknown,
  globals: StoryGlobals,
): string {
  return `${page}${formatRoute({ story, params: { ...knobsToParams(schema, config), ...pinParams(globals) } })}`;
}

/** Where the report was made from: the link back to it, and the checkout. */
export interface ReportContext {
  link: string;
  branch: string | null;
  commit: string | null;
}

/** `text` as a Markdown code span: fenced past its longest run of backticks, padded where an edge would join the fence. */
function code(text: string): string {
  const fence = '`'.repeat(Math.max(0, maxOf(text.match(/`+/g) ?? [], (run) => run.length)) + 1);
  const pad = /^`|`$/.test(text) || /^ [^]*[^ ][^]* $/.test(text) ? ' ' : '';
  return `${fence}${pad}${text}${pad}${fence}`;
}

/** `url` as a Markdown autolink, whose end the brackets mark: GitHub leaves trailing punctuation out of a bare one. */
const autolink = (url: string): string => `<${url.replace(/[<>\s]/g, (c) => encodeURIComponent(c))}>`;

/** An issue body: what the reporter wrote, then the story, the link back to it and the checkout. */
export function reportBody(report: IssueReport, context: ReportContext): string {
  const checkout = [
    context.branch === null ? null : `**Branch:** ${code(context.branch)}`,
    context.commit === null ? null : `**Commit:** ${context.commit}`,
  ].filter((line) => line !== null);
  return [
    report.body.trim(),
    '---',
    [`**Story:** ${code(report.storyId)}`, `**Reopen:** ${autolink(context.link)}`, ...checkout].join('\n'),
    '<!-- Paste a screenshot here. -->',
  ]
    .filter((part) => part !== '')
    .join('\n\n');
}

/** GitHub's new-issue page for `repo`, with the report's title, body and component label filled in. */
export function newIssueUrl(repo: IssueRepo, report: IssueReport, context: ReportContext): string {
  const params = new URLSearchParams({
    title: report.title,
    body: reportBody(report, context),
    labels: issueLabel(report.component),
  });
  return `${repo.url}/issues/new?${params}`;
}
