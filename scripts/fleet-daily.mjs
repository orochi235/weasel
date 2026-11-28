#!/usr/bin/env node
/**
 * The daily full run of `main`: the safety net under name-level selection and the pass ledger. Once a day,
 * when the fleet is idle, it runs `test:fleet main --full`, which ignores the ledger and runs every test.
 * A file that fails there while the ledger holds a pass for it under the same fingerprint is one the
 * selection missed: it goes into the ledger directory's `misses.json`, every later run sends it whatever
 * the ledger says, and `test:fleet` prints it until someone moves it to `scripts/fleet-always.json` with
 * a reason.
 *
 * launchd starts it every hour (`--install` writes the agent); it does nothing once today's run is done
 * or while another job is on the fleet. Its logs go to the ledger directory's `daily/`, kept two weeks.
 */
import { spawn, execFileSync } from 'node:child_process';
import { createWriteStream, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { failedFileOf } from './lib/fleet-first.mjs';
import { cli } from './lib/help.mjs';
import { pruneCache } from './lib/prune-cache.mjs';
import { fleetIdle, missesIn } from './lib/fleet-daily.mjs';
import { ledgerDir, openLedger } from './lib/test-ledger.mjs';
import { MISSES } from './lib/test-plan.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const LABEL = 'dev.weasel.fleet-daily';
const AGENT = join(homedir(), 'Library', 'LaunchAgents', `${LABEL}.plist`);

const { values } = cli(import.meta.url, {
  summary: "The daily full run of main: when the fleet is idle and today's run has not happened, runs every test with the ledger ignored, and lists each failure the ledger held a pass for as a miss.",
  options: {
    force: { type: 'boolean', description: "run now, even if today's run is done or the fleet is busy" },
    install: { type: 'boolean', description: 'write the launchd agent that starts this every hour, and load it' },
    uninstall: { type: 'boolean', description: 'unload and remove the launchd agent' },
  },
});

const say = (line) => console.log(`fleet-daily: ${line}`);
const dir = ledgerDir();

const plist = () => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>${LABEL}</string>
  <key>ProgramArguments</key><array><string>${process.execPath}</string><string>${join(ROOT, 'scripts', 'fleet-daily.mjs')}</string></array>
  <key>WorkingDirectory</key><string>${ROOT}</string>
  <key>EnvironmentVariables</key><dict><key>PATH</key><string>${process.env.PATH}</string></dict>
  <key>StartInterval</key><integer>3600</integer>
  <key>ProcessType</key><string>Background</string>
  <key>StandardOutPath</key><string>${join(dir, 'daily', 'launchd.log')}</string>
  <key>StandardErrorPath</key><string>${join(dir, 'daily', 'launchd.log')}</string>
</dict></plist>
`;

const launchctl = (...args) => execFileSync('launchctl', args, { stdio: 'ignore' });

if (values.install || values.uninstall) {
  try {
    launchctl('bootout', `gui/${process.getuid()}/${LABEL}`);
  } catch {
    // Not loaded yet.
  }
  if (values.uninstall) {
    rmSync(AGENT, { force: true });
    say(`removed ${AGENT}`);
  } else {
    mkdirSync(join(dir, 'daily'), { recursive: true });
    writeFileSync(AGENT, plist());
    launchctl('bootstrap', `gui/${process.getuid()}`, AGENT);
    say(`wrote and loaded ${AGENT}: every hour, from ${ROOT}`);
  }
  process.exit(0);
}

const statePath = join(dir, 'daily.json');
const state = existsSync(statePath) ? JSON.parse(readFileSync(statePath, 'utf8')) : {};
const today = new Date().toLocaleDateString('en-CA');
if (state.day === today && !values.force) {
  say(`today's run is done (${state.commit}, exit ${state.status})`);
  process.exit(0);
}
if (!values.force && !fleetIdle()) {
  say('the fleet has a job running or started in the last 3 minutes; trying again next hour');
  process.exit(0);
}

const commit = execFileSync('git', ['rev-parse', 'main'], { cwd: ROOT, encoding: 'utf8' }).trim();
mkdirSync(join(dir, 'daily'), { recursive: true });
pruneCache(join(dir, 'daily'), { before: Date.now() - 14 * 24 * 3600 * 1000 });
const logPath = join(dir, 'daily', `${today}.log`);
const log = createWriteStream(logPath);
say(`running every test on main at ${commit.slice(0, 10)}; log: ${logPath}`);
const failed = new Set();
const child = spawn(process.execPath, ['scripts/fleet-test.mjs', commit, '--full'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
let rest = '';
for (const stream of [child.stdout, child.stderr]) {
  stream.on('data', (chunk) => {
    log.write(chunk);
    const lines = (rest + chunk).split('\n');
    rest = lines.pop();
    for (const line of lines) {
      const file = failedFileOf(line);
      if (file) failed.add(file);
    }
  });
}
const status = await new Promise((done) => child.on('close', (code) => done(code ?? 1)));
log.end();

const misses = missesIn({ root: ROOT, commit, failed: [...failed], ledger: openLedger(dir) });
const missPath = join(dir, MISSES);
const known = existsSync(missPath) ? JSON.parse(readFileSync(missPath, 'utf8')) : [];
const merged = [...known, ...misses.filter((m) => !known.some((k) => k.file === m.file))];
if (merged.length > 0) writeFileSync(missPath, `${JSON.stringify(merged, null, 1)}\n`);
writeFileSync(statePath, `${JSON.stringify({ day: today, commit: commit.slice(0, 10), status, failed: failed.size, misses: misses.length })}\n`);
say(`exit ${status}: ${failed.size} failing file(s), ${misses.length} the selection missed${misses.length ? ` (listed in ${missPath})` : ''}`);
process.exit(status);
