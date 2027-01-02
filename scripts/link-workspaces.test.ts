// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';

const SCRIPT = join(import.meta.dirname, 'link-workspaces.mjs');

let host: string;
let wt: string;
beforeEach(() => {
  host = realpathSync(mkdtempSync(join(tmpdir(), 'link-workspaces-')));
  wt = join(host, '.worktrees', 'wt');
  const lock = JSON.stringify({ packages: { 'packages/a/node_modules/opentype.js': { version: '2.0.0' } } });
  for (const root of [host, wt]) {
    mkdirSync(join(root, 'packages', 'a'), { recursive: true });
    writeFileSync(join(root, 'package.json'), JSON.stringify({ workspaces: ['packages/*'] }));
    writeFileSync(join(root, 'package-lock.json'), lock);
    writeFileSync(join(root, 'packages', 'a', 'package.json'), JSON.stringify({ name: 'a' }));
  }
  mkdirSync(join(host, 'node_modules', '@weasel-js', 'core'), { recursive: true });
  for (const pkg of ['opentype.js', '@babel/parser', '.bin']) {
    mkdirSync(join(host, 'packages', 'a', 'node_modules', pkg), { recursive: true });
  }
});
afterEach(() => rmSync(host, { recursive: true, force: true }));

const link = (worktree = wt) => execFileSync(process.execPath, [SCRIPT, worktree], { stdio: 'pipe' });
const isLink = (p: string) => lstatSync(p).isSymbolicLink();

it("links a package's own installs one by one, inside a directory of the worktree's own", () => {
  link();
  const nested = join(wt, 'packages', 'a', 'node_modules');
  expect(isLink(nested)).toBe(false);
  expect(isLink(join(nested, 'opentype.js'))).toBe(true);
  expect(isLink(join(nested, '@babel'))).toBe(false);
  expect(isLink(join(nested, '@babel', 'parser'))).toBe(true);
  expect(existsSync(join(nested, '.bin'))).toBe(false);
});

it("keeps the host's install whole when npm in the worktree moves a package aside", () => {
  link();
  // What npm does to a package it replaces, before it writes the new one.
  const nested = join(wt, 'packages', 'a', 'node_modules');
  renameSync(join(nested, 'opentype.js'), join(nested, '.opentype.js-aside'));
  expect(existsSync(join(host, 'packages', 'a', 'node_modules', 'opentype.js'))).toBe(true);
});

it('relinks a package node_modules an earlier run linked whole', () => {
  symlinkSync(join(host, 'packages', 'a', 'node_modules'), join(wt, 'packages', 'a', 'node_modules'), 'dir');
  link();
  const nested = join(wt, 'packages', 'a', 'node_modules');
  expect(isLink(nested)).toBe(false);
  expect(isLink(join(nested, 'opentype.js'))).toBe(true);
});

it('borrows for a package the worktree moved into a family, and relinks it from its old directory', () => {
  link();
  expect(realpathSync(join(wt, 'node_modules', 'a'))).toBe(join(wt, 'packages', 'a'));
  // The move: the old directory stays, as the family's or as what git left of it.
  const moved = join(wt, 'packages', 'a', 'a');
  mkdirSync(moved);
  renameSync(join(wt, 'packages', 'a', 'package.json'), join(moved, 'package.json'));
  writeFileSync(join(wt, 'package.json'), JSON.stringify({ workspaces: ['packages/*', 'packages/a/*'] }));
  writeFileSync(join(wt, 'package-lock.json'), JSON.stringify({ packages: { 'packages/a/a/node_modules/opentype.js': { version: '2.0.0' } } }));
  link();
  expect(realpathSync(join(wt, 'node_modules', 'a'))).toBe(moved);
  expect(realpathSync(join(moved, 'node_modules', 'opentype.js'))).toBe(join(host, 'packages', 'a', 'node_modules', 'opentype.js'));
});

it('refuses a worktree whose package installs another version', () => {
  writeFileSync(join(wt, 'package-lock.json'), JSON.stringify({ packages: { 'packages/a/node_modules/opentype.js': { version: '3.0.0' } } }));
  expect(() => link()).toThrow(/installs different dependencies/);
});

it("links every package of the main checkout's into a worktree outside it, but no workspace package it lacks", () => {
  for (const pkg of ['oxc-parser', '@babel/core']) mkdirSync(join(host, 'node_modules', pkg), { recursive: true });
  mkdirSync(join(host, 'packages', 'gone'));
  symlinkSync(join(host, 'packages', 'gone'), join(host, 'node_modules', 'gone'), 'dir');
  const git = (...args: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd: host, stdio: 'pipe' });
  git('init', '-q');
  git('add', 'package.json', 'package-lock.json', 'packages/a/package.json');
  git('commit', '-q', '-m', 'a');
  const outside = join(realpathSync(mkdtempSync(join(tmpdir(), 'link-outside-'))), 'wt');
  try {
    git('worktree', 'add', '-q', '--detach', outside);
    link(outside);
    const installed = join(outside, 'node_modules');
    expect(isLink(installed)).toBe(false);
    expect(realpathSync(join(installed, 'oxc-parser'))).toBe(join(host, 'node_modules', 'oxc-parser'));
    expect(realpathSync(join(installed, '@babel', 'core'))).toBe(join(host, 'node_modules', '@babel', 'core'));
    expect(realpathSync(join(installed, 'a'))).toBe(join(outside, 'packages', 'a'));
    expect(existsSync(join(installed, 'gone'))).toBe(false);
  } finally {
    rmSync(join(outside, '..'), { recursive: true, force: true });
  }
});
