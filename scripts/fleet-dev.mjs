#!/usr/bin/env node
/**
 * Serves this checkout's dev servers from a fleet node instead of this machine, and keeps them current.
 *
 * Installs into one scratch tree on the node (`weasel-dev`, so a node holds at most one), runs the named apps there
 * as one onto service, prints their addresses, and syncs every edit made here until Ctrl-C, which stops the service.
 * `--drop` also removes the tree from the node. A tree already serving is refused unless `--take` replaces it.
 *
 *   npm run dev:fleet                         # draw and forge
 *   npm run dev:fleet -- draw site --node teitou
 *   npm run dev:fleet -- --drop
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { lookup } from 'node:dns/promises';
import { fileURLToPath } from 'node:url';
import { FLEET_DEV_APPS } from './lib/fleet-dev-apps.mjs';
import { cli } from './lib/help.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const APPS = FLEET_DEV_APPS;

const { values, positionals } = cli(import.meta.url, {
  summary: "Serves this checkout's dev servers (draw and forge by default) from a fleet node, syncing every edit made here until Ctrl-C, which stops them.",
  positionals: "[<app>…]",
  options: {
    node: { type: 'string', placeholder: '<node>', description: 'serve from this node rather than the one onto picks' },
    tree: { type: 'string', placeholder: '<name>', default: 'weasel-dev', description: 'the scratch tree on the node; another name runs a second copy' },
    take: { type: 'boolean', description: 'replace a tree that is already serving' },
    drop: { type: 'boolean', description: 'stop the service and remove the tree from the node, then exit' },
  },
  notes: `Apps: ${Object.keys(APPS).join(', ')}.`,
});
const { drop, take, node: pinned, tree } = values;
const names = positionals.length ? positionals : ['draw', 'forge'];
for (const name of names) if (!APPS[name]) throw new Error(`fleet-dev: no app "${name}"; one of ${Object.keys(APPS).join(', ')}`);

const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim();
const onto = (a, opts = {}) => spawnSync('onto', a, { cwd: ROOT, encoding: 'utf8', stdio: ['inherit', 'pipe', 'pipe'], ...opts });
const say = (line) => console.log(`fleet-dev: ${line}`);

const nodeOfService = () => onto(['service', 'where', tree]).stdout.trim().split(/[\s.:]/)[0] || undefined;

if (drop) {
  const node = pinned ?? nodeOfService();
  onto(['service', 'down', '--drop', tree], { stdio: 'inherit' });
  if (node) onto(['drop', node, tree], { stdio: 'inherit' });
  process.exit(0);
}

// Another session's servers in the same tree would be stopped and its files synced over.
const serving = nodeOfService();
if (serving && !take) {
  say(`${tree} is already serving on ${serving}. Pass --tree <name> for a second copy, or --take to replace it.`);
  process.exit(1);
}

// Reinstall only when the lockfile differs from the one last installed, so a warm tree starts in seconds.
const base = git('merge-base', 'HEAD', 'origin/main');
const install = 'cmp -s package-lock.json node_modules/.fleet-dev-lock || (npm ci --no-audit --no-fund && cp package-lock.json node_modules/.fleet-dev-lock)';
// A job no longer makes a named tree (onto pools them), so the tree is made by a sync on a node chosen first.
const chosenNode = () => {
  const ran = onto(['do', '--ref', base, '--kind', 'build', '--icon', 'hammer', '--task', `${tree}-place`,
    '--about', 'Lets onto choose the node fleet-dev serves from.', '--expect', '1m', '--', 'true']);
  return `${ran.stdout}${ran.stderr}`.match(/^(\S+)\s+chosen:/m)?.[1];
};
const node = pinned ?? serving ?? chosenNode();
if (!node) throw new Error('fleet-dev: could not tell which node onto picked; pass --node');
if (onto(['sync', '--ref', base, '--in', tree, node], { stdio: 'inherit' }).status !== 0) process.exit(1);
say(`installing into ${tree} on ${node}`);
const started = Date.now();
// Streamed rather than captured: an install runs for minutes, and onto names the node it picked as it goes.
const ran = await new Promise((done) => {
  const child = spawn('onto', ['do', '--ref', base, '--in', tree, '--kind', 'build', '--icon', 'hammer', '--task', `${tree}-install`,
    '--about', 'Installs dependencies in the scratch tree fleet-dev serves dev servers from.', '--expect', '5m',
    '--node', node, '--', 'sh', '-c', install], { cwd: ROOT, stdio: ['inherit', 'pipe', 'pipe'] });
  let text = '';
  for (const [from, to] of [[child.stdout, process.stdout], [child.stderr, process.stderr]]) {
    from.on('data', (chunk) => { text += chunk; to.write(chunk); });
  }
  child.on('close', (status) => done({ status, text }));
});
if (ran.status !== 0) process.exit(ran.status ?? 1);
say(`installed on ${node} in ${Math.round((Date.now() - started) / 1000)}s`);

// One service, since a node runs one job per tree. WAKE_EXTRA keeps each vite from taking over another copy's port,
// and CI has alpo serve the installed libraries rather than the node's own checkouts.
const servers = names.map((n) => `"CI=1 WAKE_EXTRA=${APPS[n].port} npx vite --config ${APPS[n].config} --port ${APPS[n].port}"`);
onto(['service', 'down', tree]);
const up = onto(['service', 'up', tree, '--in', tree, '--prefer', node, ...names.flatMap((n) => ['--port', String(APPS[n].port)]),
  '--icon', 'rectangle.and.pencil.and.ellipsis', '--about', `Dev servers (${names.join(', ')}) for a session driving them from another machine.`,
  '--', 'sh', '-c', `npx concurrently -n ${names.join(',')} ${servers.join(' ')}`], { stdio: 'inherit' });
if (up.status !== 0) process.exit(up.status ?? 1);
// Headless Chrome does not resolve `.local` names, so the address goes beside the name.
const address = await lookup(`${node}.local`, { family: 4 }).then((a) => a.address, () => null);
for (const n of names) {
  const at = `:${APPS[n].port}${APPS[n].path}`;
  say(`${n}  http://${node}.local${at}${address ? `  http://${address}${at}` : ''}`);
}

let sync;
const stop = () => {
  sync?.kill();
  onto(['service', 'down', tree], { stdio: 'inherit' });
  process.exit(0);
};
process.once('SIGINT', stop);
process.once('SIGTERM', stop);
process.once('SIGHUP', stop);
say('syncing edits; Ctrl-C stops the servers');
sync = spawn('onto', ['sync', '--watch', '--alone', '--ref', base, '--in', tree, node], { cwd: ROOT, stdio: 'inherit' });
sync.on('close', stop);
