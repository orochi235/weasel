// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer, type IncomingMessage, request, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { withStalledCommand } from '../../testing/stalledCommand';
import { type Git, runGit } from '../history';
import { ISSUE_LIMIT, type IssuesAnswer } from './answer';
import { type Gh, ghRunner, type GhResult, repoOf, serveIssues } from './endpoint';

type Handler = (req: IncomingMessage, res: ServerResponse, next: (err?: unknown) => void) => void;

const GIT: Record<string, string> = {
  // A fork's checkout: it fetches upstream and pushes to acme's.
  'remote get-url origin': 'git@github.com:upstream/widgets.git\n',
  'remote get-url --push origin': 'git@github.com:acme/widgets.git\n',
  'branch --show-current': 'slider-fix\n',
  'rev-parse HEAD': 'abc1234def\n',
};
const git: Git = async (args) => {
  const out = GIT[args.join(' ')];
  if (out === undefined) throw new Error(`unexpected git ${args.join(' ')}`);
  return out;
};

let server: Server | null = null;

afterEach(() => {
  server?.close();
  server = null;
});

/**
 * Serves the endpoint at `/` with `gh` answering `result`, and answers the status and body of a GET of `path`, sent
 * with `headers` and under vite's `allowedHosts`.
 */
async function get(
  path: string,
  gh: Gh,
  headers: Record<string, string> = {},
  allowedHosts?: string[] | true,
  config: { server?: object; preview?: object } = {},
  checkout: { root: string; git: Git } = { root: '/repo', git },
): Promise<{ status: number; body: IssuesAnswer }> {
  let handler: Handler | null = null;
  const vite = {
    middlewares: { use: (fn: Handler) => (handler = fn) },
    config: { server: { allowedHosts, ...config.server }, preview: { ...config.preview } },
    resolvedUrls: null,
  };
  serveIssues(vite as never, '/', () => checkout.root, { gh, git: checkout.git });
  server = createServer((req, res) => handler!(req, res, () => ((res.statusCode = 404), res.end('{}'))));
  await new Promise<void>((done) => server!.listen(0, '127.0.0.1', done));
  const { port } = server.address() as AddressInfo;
  return new Promise((done, fail) => {
    const req = request({ host: '127.0.0.1', port, path, headers }, (res) => {
      let text = '';
      res.setEncoding('utf8');
      res.on('data', (chunk: string) => (text += chunk));
      res.on('end', () => done({ status: res.statusCode ?? 0, body: JSON.parse(text) as IssuesAnswer }));
    });
    req.on('error', fail);
    req.end();
  });
}

const answering = (result: GhResult) => vi.fn<Gh>(async () => result);

describe('ghRunner', () => {
  it.skipIf(process.platform === 'win32')('answers a failure when gh stalls past its timeout', async () => {
    const result = await withStalledCommand('gh', () => ghRunner(200)(['issue', 'list'], tmpdir()));
    expect(result).toEqual({ failed: 'gh did not answer within 0.2s', code: null });
  });
});

describe('repoOf', () => {
  it("keeps a web remote's port in its host, and drops an SSH remote's", () => {
    expect(repoOf('https://ghe.example.com:8443/org/app.git')).toEqual({
      slug: 'org/app',
      url: 'https://ghe.example.com:8443/org/app',
      ghRepo: 'ghe.example.com:8443/org/app',
    });
    expect(repoOf('https://ghe.example.com:443/org/app')?.ghRepo).toBe('ghe.example.com/org/app');
    expect(repoOf('http://ghe.example.com:8080/org/app')?.url).toBe('http://ghe.example.com:8080/org/app');
    expect(repoOf('ssh://git@ghe.example.com:2222/org/app.git')?.ghRepo).toBe('ghe.example.com/org/app');
  });

  it('reads owner and name from the scp form, a URL, and an SSH alias under github.com', () => {
    expect(repoOf('git@github.com:acme/widgets.git')).toEqual({
      slug: 'acme/widgets',
      url: 'https://github.com/acme/widgets',
      ghRepo: 'acme/widgets',
    });
    expect(repoOf('https://github.com/acme/widgets')?.slug).toBe('acme/widgets');
    expect(repoOf('ssh://git@github.com:22/acme/widgets.git')?.slug).toBe('acme/widgets');
    expect(repoOf('git@work.github.com:acme/widgets.git')?.url).toBe('https://github.com/acme/widgets');
    expect(repoOf('git@github.com-work:acme/widgets.git')).toEqual({
      slug: 'acme/widgets',
      url: 'https://github.com/acme/widgets',
      ghRepo: 'acme/widgets',
    });
    expect(repoOf('git@github.com_work:acme/widgets.git')?.ghRepo).toBe('acme/widgets');
    expect(repoOf('git@github-work:acme/widgets.git')?.ghRepo).toBe('acme/widgets');
    expect(repoOf('git@github:acme/widgets.git')?.url).toBe('https://github.com/acme/widgets');
    expect(repoOf('git@github-enterprise.acme.test:acme/widgets.git')?.ghRepo).toBe('github-enterprise.acme.test/acme/widgets');
    expect(repoOf('git@github.community.test:acme/widgets.git')?.ghRepo).toBe('github.community.test/acme/widgets');
  });

  it('names an Enterprise host to gh, and nothing for a path that is not a repository', () => {
    expect(repoOf('git@ghe.acme.test:team/widgets.git')).toEqual({
      slug: 'team/widgets',
      url: 'https://ghe.acme.test/team/widgets',
      ghRepo: 'ghe.acme.test/team/widgets',
    });
    expect(repoOf('/srv/git/widgets.git')).toBeNull();
  });

  it('names nothing for a host known not to be GitHub, at its own domain or self-hosted', () => {
    for (const remote of [
      'git@gitlab.com:team/app.git',
      'https://gitlab.com/team/app.git',
      'git@bitbucket.org:team/app.git',
      'https://codeberg.org/team/app',
      'git@gitlab.acme.test:team/app.git',
      'ssh://git@gitlab:2222/team/app.git',
    ]) {
      expect(repoOf(remote), remote).toBeNull();
    }
    expect(repoOf('git@mygitlab.acme.test:team/app.git')?.ghRepo).toBe('mygitlab.acme.test/team/app');
  });
});

describe('serveIssues', () => {
  it('answers 502 with the checkout when gh prints JSON that is not a list of issues', async () => {
    const issue = { number: 12, title: 'Thumb drifts', url: 'https://github.com/acme/widgets/issues/12', createdAt: '2026-10-20T12:00:00Z' };
    const lacking = ['[{}]', JSON.stringify([{ ...issue, url: undefined }]), JSON.stringify([{ ...issue, number: '12' }])];
    for (const stdout of ['{"message":"Not Found"}', 'null', '[null]', ...lacking]) {
      const { status, body } = await get('/__forge/issues?component=Slider', answering({ stdout }));
      expect(status).toBe(502);
      expect(body).toMatchObject({ branch: 'slider-fix', commit: 'abc1234def', error: 'gh answered something that is not a list of issues' });
    }
  });

  it('lists the component’s open issues through gh, with the checkout’s repo, branch and commit', async () => {
    const gh = answering({
      stdout: JSON.stringify([{ number: 12, title: 'Thumb drifts', url: 'https://github.com/acme/widgets/issues/12', createdAt: '2026-10-20T12:00:00Z' }]),
    });
    const { status, body } = await get('/__forge/issues?component=Slider', gh);
    expect(status).toBe(200);
    expect(body).toEqual({
      repo: { slug: 'acme/widgets', url: 'https://github.com/acme/widgets' },
      branch: 'slider-fix',
      commit: 'abc1234def',
      issues: [{ number: 12, title: 'Thumb drifts', url: 'https://github.com/acme/widgets/issues/12', opened: '2026-10-20T12:00:00Z' }],
    });
    const [args, cwd] = gh.mock.calls[0]!;
    expect(cwd).toBe('/repo');
    expect(args).toEqual(expect.arrayContaining(['issue', 'list', '-R', 'acme/widgets', '--label', 'forge:Slider', '--json']));
  });

  it('says gh is missing rather than failing, and still names the checkout', async () => {
    const { status, body } = await get('/__forge/issues?component=Slider', answering({ missing: true }));
    expect(status).toBe(200);
    expect(body.issues).toBeUndefined();
    expect(body.unavailable).toMatch(/not installed/);
    expect(body.repo?.slug).toBe('acme/widgets');
    expect(body.commit).toBe('abc1234def');
  });

  it('says gh is not logged in when it exits asking for a login', async () => {
    const gh = answering({ failed: 'To get started with GitHub CLI, please run:  gh auth login', code: 4 });
    const { status, body } = await get('/__forge/issues?component=Slider', gh);
    expect(status).toBe(200);
    expect(body.unavailable).toMatch(/not logged in/);
  });

  it('passes on any other gh failure as an error', async () => {
    const { status, body } = await get('/__forge/issues?component=Slider', answering({ failed: 'HTTP 502', code: 1 }));
    expect(status).toBe(502);
    expect(body.error).toBe('HTTP 502');
  });

  it('asks gh for one more than it lists, and links to the rest when there are more', async () => {
    const many = Array.from({ length: ISSUE_LIMIT + 1 }, (_, i) => ({
      number: i + 1,
      title: `Issue ${i + 1}`,
      url: `https://github.com/acme/widgets/issues/${i + 1}`,
      createdAt: '2026-10-20T12:00:00Z',
    }));
    const gh = answering({ stdout: JSON.stringify(many) });
    const { body } = await get('/__forge/issues?component=Slider', gh);
    const args = gh.mock.calls[0]![0];
    expect(args[args.indexOf('--limit') + 1]).toBe(String(ISSUE_LIMIT + 1));
    expect(body.issues).toHaveLength(ISSUE_LIMIT);
    expect(body.more).toBe('https://github.com/acme/widgets/issues?q=is%3Aissue%20is%3Aopen%20label%3A%22forge%3ASlider%22');
    const { body: few } = await get('/__forge/issues?component=Slider', answering({ stdout: JSON.stringify(many.slice(1)) }));
    expect(few.issues).toHaveLength(ISSUE_LIMIT);
    expect(few.more).toBeUndefined();
  });

  it('refuses a request that names no component, without running gh', async () => {
    const gh = answering({ stdout: '[]' });
    const { status } = await get('/__forge/issues', gh);
    expect(status).toBe(400);
    expect(gh).not.toHaveBeenCalled();
  });
});

describe('serveIssues for a checkout with no commit', () => {
  it("names the branch HEAD is on, and none once HEAD is detached", async () => {
    const root = mkdtempSync(join(tmpdir(), 'forge-issues-'));
    const sh = (...args: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args], { cwd: root });
    const ask = () => get('/__forge/issues?component=Button', answering({ stdout: '[]' }), {}, undefined, {}, { root, git: runGit });
    try {
      sh('init', '-q', '-b', 'main');
      expect((await ask()).body).toMatchObject({ branch: 'main', commit: null });
      server?.close();
      sh('commit', '-q', '--allow-empty', '-m', 'a');
      sh('checkout', '-q', '--detach');
      expect((await ask()).body.branch).toBeNull();
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('serveIssues for a name gh would split', () => {
  it('refuses a component holding a comma, a quote, or a control character, without running gh', async () => {
    const gh = answering({ stdout: '[]' });
    for (const name of ['Foo,Bar', 'Foo"', 'Foo%0ABar']) {
      expect((await get(`/__forge/issues?component=${name}`, gh)).status).toBe(400);
    }
    expect(gh).not.toHaveBeenCalled();
  });
});

describe('serveIssues for a page that is not this server', () => {
  it('refuses a Host another name was rebound from, and a foreign Origin, without running gh', async () => {
    const gh = answering({ stdout: '[]' });
    expect((await get('/__forge/issues?component=Button', gh, { host: 'evil.example:5173' })).status).toBe(403);
    expect((await get('/__forge/issues?component=Button', gh, { origin: 'http://evil.example' })).status).toBe(403);
    expect(gh).not.toHaveBeenCalled();
  });

  it('answers a loopback name, an address, and a host vite allows', async () => {
    const gh = answering({ stdout: '[]' });
    expect((await get('/__forge/issues?component=Button', gh, { host: 'localhost:8080' })).status).toBe(200);
    expect((await get('/__forge/issues?component=Button', gh, { host: '[::1]:8080' })).status).toBe(200);
    expect((await get('/__forge/issues?component=Button', gh, { host: 'box.lan:5173' }, ['.lan'])).status).toBe(200);
    expect((await get('/__forge/issues?component=Button', gh, { host: 'box.lan:5173' }, true)).status).toBe(200);
  });

  it('answers a host vite allows from its config: server.origin, the HMR host, server.host, and preview.host', async () => {
    const gh = answering({ stdout: '[]' });
    const host = { host: 'Dev.Example.test:5173' };
    const at = (config: { server?: object; preview?: object }) => get('/__forge/issues?component=Button', gh, host, undefined, config);
    expect((await at({ server: { origin: 'http://dev.example.test:5173' } })).status).toBe(200);
    expect((await at({ server: { hmr: { host: 'dev.example.test' } } })).status).toBe(200);
    expect((await at({ server: { ws: { host: 'dev.example.test' } } })).status).toBe(200);
    expect((await at({ server: { host: 'dev.example.test' } })).status).toBe(200);
    expect((await at({ preview: { host: 'dev.example.test' } })).status).toBe(200);
    expect((await at({ server: { origin: 'http://other.example.test' } })).status).toBe(403);
  });

  it('matches only its own path, not one a leading // turns into a host', async () => {
    const gh = answering({ stdout: '[]' });
    expect((await get('//anything/__forge/issues?component=Button', gh)).status).toBe(404);
    expect((await get('/__forge/issues?component=Button', gh)).status).toBe(200);
  });
});
