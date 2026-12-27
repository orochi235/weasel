import { execFile } from 'node:child_process';
import type { ServerResponse } from 'node:http';
import type { ViteDevServer } from 'vite';
import { ownHost, ownOrigin, protocolOf, requestPath } from '../capture/endpoint.ts';
import { type Git, runGit } from '../history.ts';
import { type ForgeIssue, ISSUE_LIMIT, ISSUES_PATH, type IssueRepo, type IssuesAnswer, issueLabel } from './answer.ts';

/** What one `gh` run came to: its stdout, no `gh` on the PATH, or a failure with its exit code and what it said. */
export type GhResult = { stdout: string } | { missing: true } | { failed: string; code: number | null };

/** Runs `gh` in `cwd` under the machine's own login. */
export type Gh = (args: readonly string[], cwd: string) => Promise<GhResult>;

/** A `gh` runner that ends a run lasting past `timeoutMs`, such as one stalled on the network, as a failure. */
export const ghRunner =
  (timeoutMs: number): Gh =>
  (args, cwd) =>
    new Promise((done) => {
      execFile(
        'gh',
        [...args],
        { cwd, maxBuffer: 16 << 20, timeout: timeoutMs, env: { ...process.env, GH_PROMPT_DISABLED: '1' } },
        (error, stdout, stderr) => {
          if (!error) return done({ stdout });
          if ((error as NodeJS.ErrnoException).code === 'ENOENT') return done({ missing: true });
          if (error.killed) return done({ failed: `gh did not answer within ${timeoutMs / 1000}s`, code: null });
          done({ failed: stderr.trim() || error.message, code: typeof error.code === 'number' ? error.code : null });
        },
      );
    });

export const runGh: Gh = ghRunner(30_000);

/** A GitHub repository as `gh -R` names it and as its page is found. */
export interface RemoteRepo extends IssueRepo {
  /** What `gh -R` takes: `owner/name` on github.com, `host/owner/name` on an Enterprise host. */
  ghRepo: string;
}

const SCP = /^(?:[^@\s/]+@)?(?<host>[\w.-]+):(?!\/)(?<owner>[\w.-]+)\/(?<name>[\w.-]+?)(?:\.git)?\/?$/;
const URL_FORM =
  /^(?<scheme>ssh|git|https?):\/\/(?:[^@/\s]+@)?(?<host>[\w.-]+)(?::(?<port>\d+))?\/(?<owner>[\w.-]+)\/(?<name>[\w.-]+?)(?:\.git)?\/?$/;

/** Hosts that serve git and are not GitHub: GitLab, Bitbucket, and the like, at their own domains or self-hosted. */
const NOT_GITHUB =
  /^(?:(?:[\w-]+\.)*(?:gitlab\.com|bitbucket\.org|codeberg\.org|gitea\.com|git\.sr\.ht|dev\.azure\.com|visualstudio\.com|sourceforge\.net)|(?:gitlab|bitbucket|gitea|forgejo)(?:[.-][\w.-]+)?)$/i;

/** A host under `github.com`, or an SSH alias named for it: `work.github.com`, `github.com-work`, or a single label
 *  such as `github` or `github-work`, which no Enterprise host reached over a network is. */
const GITHUB_ALIAS = /^(?:(?:[\w-]+\.)*github\.com(?:[-_][\w-]+)?|github(?:[-_][\w-]+)?)$/i;

/**
 * The repository a remote URL names, in either the `git@host:owner/name.git` or the URL form. A host under
 * `github.com` or named for it, such as an SSH alias `work.github.com`, `github.com-work`, or `github-work`, is taken
 * as github.com. An HTTP(S) remote's port is its pages' port too, and kept; an SSH or git port is not the web's, and
 * dropped. Any other host is taken for GitHub Enterprise, except a known git host that is not GitHub, which names no
 * repository.
 */
export function repoOf(remote: string): RemoteRepo | null {
  const { host: rawHost = '', owner = '', name = '', scheme = 'https', port } =
    (SCP.exec(remote.trim()) ?? URL_FORM.exec(remote.trim()))?.groups ?? {};
  if (!rawHost || NOT_GITHUB.test(rawHost)) return null;
  const web = scheme === 'http' ? 'http' : 'https';
  const kept = port !== undefined && /^https?$/.test(scheme) && port !== (web === 'https' ? '443' : '80') ? `:${port}` : '';
  const host = GITHUB_ALIAS.test(rawHost) ? 'github.com' : `${rawHost}${kept}`;
  const slug = `${owner}/${name}`;
  return { slug, url: `${host === 'github.com' ? 'https' : web}://${host}/${slug}`, ghRepo: host === 'github.com' ? slug : `${host}/${slug}` };
}

const attempt = async (run: () => Promise<string>): Promise<string | null> => {
  try {
    return (await run()).trim() || null;
  } catch {
    return null;
  }
};

/** gh's exit code for a command that needs a login it does not have. */
const GH_AUTH_EXIT = 4;

interface GhIssue {
  number: number;
  title: string;
  url: string;
  createdAt: string;
}

const isIssue = (value: unknown): value is GhIssue => {
  if (typeof value !== 'object' || value === null) return false;
  const { number, title, url, createdAt } = value as Record<string, unknown>;
  return typeof number === 'number' && typeof title === 'string' && typeof url === 'string' && typeof createdAt === 'string';
};

const isIssueList = (value: unknown): value is GhIssue[] => Array.isArray(value) && value.every(isIssue);

const json = (res: ServerResponse, status: number, body: unknown) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
};

/**
 * Answers a GET of `<base>__forge/issues?component=<name>` with an `IssuesAnswer`: the open issues labeled
 * `forge:<name>` in the repository `origin` pushes to, listed by `gh` under the machine's own login, and the branch and
 * commit checked out at `root`. A request whose `Host` or `Origin` is not this server's is refused, since it answers
 * ahead of vite's own host check.
 */
export function serveIssues(
  server: Pick<ViteDevServer, 'middlewares' | 'config' | 'resolvedUrls'>,
  base: string,
  root: () => string,
  { gh = runGh, git = runGit }: { gh?: Gh; git?: Git } = {},
): void {
  const answer = async (component: string): Promise<{ status: number; body: IssuesAnswer }> => {
    const cwd = root();
    const [remote, branch, commit] = await Promise.all([
      attempt(() => git(['remote', 'get-url', '--push', 'origin'], cwd)),
      // Empty on a detached HEAD, and answered on a branch with no commit yet, where `rev-parse` fails.
      attempt(() => git(['branch', '--show-current'], cwd)),
      attempt(() => git(['rev-parse', 'HEAD'], cwd)),
    ]);
    const found = remote === null ? null : repoOf(remote);
    const context: IssuesAnswer = {
      repo: found && { slug: found.slug, url: found.url },
      branch,
      commit,
    };
    if (!found) return { status: 200, body: { ...context, unavailable: 'This checkout’s origin is not a GitHub repository.' } };
    const fields = 'number,title,url,createdAt';
    const label = issueLabel(component);
    const limit = String(ISSUE_LIMIT + 1);
    const result = await gh(
      ['issue', 'list', '-R', found.ghRepo, '--label', label, '--state', 'open', '--limit', limit, '--json', fields],
      cwd,
    );
    if ('missing' in result) return { status: 200, body: { ...context, unavailable: 'The GitHub CLI (gh) is not installed.' } };
    if ('failed' in result) {
      if (result.code === GH_AUTH_EXIT || /gh auth login/.test(result.failed)) {
        return { status: 200, body: { ...context, unavailable: 'The GitHub CLI (gh) is not logged in. Run gh auth login.' } };
      }
      return { status: 502, body: { ...context, error: result.failed } };
    }
    let listed: unknown;
    try {
      listed = JSON.parse(result.stdout);
    } catch {
      return { status: 502, body: { ...context, error: 'gh answered something that is not JSON' } };
    }
    if (!isIssueList(listed)) return { status: 502, body: { ...context, error: 'gh answered something that is not a list of issues' } };
    const issues = listed
      .slice(0, ISSUE_LIMIT)
      .map(({ number, title, url, createdAt }): ForgeIssue => ({ number, title, url, opened: createdAt }));
    if (listed.length <= ISSUE_LIMIT) return { status: 200, body: { ...context, issues } };
    const more = `${found.url}/issues?q=${encodeURIComponent(`is:issue is:open label:"${label}"`)}`;
    return { status: 200, body: { ...context, issues, more } };
  };

  server.middlewares.use((req, res, next) => {
    if (requestPath(req.url) !== `${base}${ISSUES_PATH}`) return next();
    if (req.method !== 'GET') return next();
    const protocol = protocolOf(req);
    const origin = req.headers.origin;
    if (!ownHost(req, protocol, server) || (origin !== undefined && !ownOrigin(origin, req, protocol, server))) {
      return json(res, 403, { error: 'issues are only listed for this server’s own pages' });
    }
    const query = req.url?.includes('?') ? req.url.slice(req.url.indexOf('?') + 1) : '';
    const component = new URLSearchParams(query).get('component')?.trim();
    if (!component) return json(res, 400, { error: 'name a component: ?component=<name>' });
    // gh reads `--label` as comma-separated values, and the search link quotes the label.
    if (/[,"\p{Cc}]/u.test(component)) return json(res, 400, { error: 'a component name holds no comma, quote, or control character' });
    answer(component).then(({ status, body }) => json(res, status, body), next);
  });
}
