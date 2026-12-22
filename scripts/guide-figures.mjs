#!/usr/bin/env node
/**
 * Draws the guide's figures. Each ```weasel-figure fence in docs/guide/content holds a Mermaid diagram; this renders
 * it with weasel's own diagram and plot packages, in headless Chromium against Stoat's figure page
 * (apps/guide-stoat/figure.html), once per color scheme, and writes the two merged (lib/guide-figure-schemes.mjs)
 * to docs/guide/content/figures/<hash>.svg, named for the hash of the source,
 * which docs/guide/hooks/embeds.py points the chapter at. A figure already drawn is not drawn again, and an SVG no
 * fence names any more is deleted, so the folder holds exactly the figures the chapters use. Under dev:guide the same
 * Stoat server is the one the chapters' embeds load from.
 */
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, watch, writeFileSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cli } from './lib/help.mjs';
import { mergeSchemes } from './lib/guide-figure-schemes.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const CONTENT = join(ROOT, 'docs/guide/content');
const OUT = join(CONTENT, 'figures');

/** The fence the guide's hook reads too: its body, trimmed, is the source and is what the file's name hashes. */
const FENCE = /^```weasel-figure[^\n]*\n([\s\S]*?)^```[ \t]*$/gm;

/** Raised when what a figure's file holds changes, so every figure is drawn again. embeds.py hashes the same. */
const FORMAT = 'schemes-1';

/** The name a figure's SVG is written under: embeds.py computes the same. */
export const figureKey = (source) => createHash('sha1').update(`${FORMAT}\n${source.trim()}`).digest('hex').slice(0, 12);

function markdownFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? markdownFiles(join(dir, e.name)) : e.name.endsWith('.md') ? [join(dir, e.name)] : []);
}

/** Every figure the chapters hold, by key, with the file it first appears in. */
function figuresIn(dir) {
  const figures = new Map();
  for (const file of markdownFiles(dir)) {
    for (const m of readFileSync(file, 'utf8').matchAll(FENCE)) {
      const source = m[1].trim();
      const key = figureKey(source);
      if (!figures.has(key)) figures.set(key, { source, file: relative(ROOT, file) });
    }
  }
  return figures;
}

/** The machine's shared headless Chrome (CDP on 127.0.0.1:9222) when one is running, else a headless Chromium of our own. */
async function openBrowser() {
  const { chromium } = await import('@playwright/test');
  try {
    const browser = await chromium.connectOverCDP('http://127.0.0.1:9222', { timeout: 2000 });
    return { browser, context: await browser.newContext(), shared: true };
  } catch {
    const browser = await chromium.launch({ headless: true });
    return { browser, context: await browser.newContext(), shared: false };
  }
}

/**
 * The Stoat figure page, served for as long as the script runs, on any free port unless `server` names one. A server
 * on a free port can run beside `dev:stoat`, so it optimizes deps into a cache of its own; one on the dev port stands
 * in for `dev:stoat` and shares its cache.
 */
async function openFigureServer(serverOptions = { port: 0, strictPort: false, host: '127.0.0.1' }) {
  const { createServer } = await import('vite');
  const besideDev = serverOptions.port === 0;
  const server = await createServer({
    configFile: join(ROOT, 'apps/guide-stoat/vite.config.ts'),
    ...(besideDev ? { cacheDir: join(ROOT, 'node_modules/.vite-stoat-figures') } : {}),
    server: serverOptions,
    logLevel: 'warn',
  });
  await server.listen();
  return server;
}

/** Stoat on its own dev port, where the guide's embeds load it from; undefined when something already serves there. */
async function openEmbedServer() {
  try {
    return await openFigureServer({});
  } catch (error) {
    console.log(`guide embeds: not starting Stoat (${error.message}); the embeds use what is on its port`);
    return undefined;
  }
}

/**
 * Bring the figures folder in line with the chapters: delete what no fence names, draw what is missing. The figure
 * server starts on the first pass that has something to draw. Returns how many figures failed.
 */
async function drawPass(state) {
  const figures = figuresIn(CONTENT);
  mkdirSync(OUT, { recursive: true });
  for (const name of readdirSync(OUT)) {
    if (!figures.has(name.replace(/\.svg$/, ''))) rmSync(join(OUT, name));
  }
  const todo = [...figures].filter(([key]) => !existsSync(join(OUT, `${key}.svg`)));
  if (todo.length === 0) {
    if (!state.watching) console.log(`guide figures: all ${figures.size} drawn already`);
    return 0;
  }

  state.server ??= await openFigureServer();
  const base = state.server.resolvedUrls.local[0];
  // A context per pass, not one held open: the shared browser closes a context left idle.
  const { browser, context, shared } = await openBrowser();
  let failed = 0;
  try {
    const page = await context.newPage();
    page.on('pageerror', (e) => console.error(`figure page: ${e.message}`));
    await page.goto(`${base}figure.html`);
    await page.waitForFunction(() => typeof window.renderFigure === 'function');
    await page.evaluate(() => window.figureFontsReady);
    for (const [i, [key, { source, file }]] of todo.entries()) {
      try {
        const draw = (scheme) => page.evaluate(([src, sc]) => window.renderFigure(src, sc), [source, scheme]);
        const light = await draw('light');
        const dark = await draw('dark');
        writeFileSync(join(OUT, `${key}.svg`), mergeSchemes(light.svg, dark.svg, key));
        console.log(`${i + 1}/${todo.length} ${key} (${file})`);
        for (const w of light.warnings) console.log(`  warning: ${w}`);
      } catch (error) {
        failed++;
        console.error(`${i + 1}/${todo.length} ${key} (${file}) failed: ${error.message}`);
      }
    }
  } finally {
    // The shared browser is everyone's: close only the context made here.
    await (shared ? context.close() : browser.close());
  }
  return failed;
}

/**
 * Run `command` with the figures kept current: every change to a chapter redraws what it needs. The command is told
 * through GUIDE_FIGURES_WATCH, so the guide's hook shows a figure still being drawn rather than failing the page.
 */
async function watchWhile(command, state) {
  state.watching = true;
  let timer;
  let running = Promise.resolve();
  const watcher = watch(CONTENT, { recursive: true }, (_, name) => {
    if (!name?.endsWith('.md')) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      running = running.then(() => drawPass(state)).catch((e) => console.error(`guide figures: ${e.message}`));
    }, 150);
  });
  const child = spawn(command[0], command.slice(1), { stdio: 'inherit', env: { ...process.env, GUIDE_FIGURES_WATCH: '1' } });
  const stop = () => child.kill('SIGTERM');
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  const code = await new Promise((resolve) => child.on('exit', (c, signal) => resolve(c ?? (signal ? 1 : 0))));
  watcher.close();
  clearTimeout(timer);
  await running;
  return code;
}

async function main() {
  const { values, rest } = cli(import.meta.url, {
    summary: "Draws the guide's ```weasel-figure Mermaid fences to SVG with weasel's diagram packages, in headless Chromium.",
    notes:
      'Writes docs/guide/content/figures/<hash>.svg and deletes any SVG there no fence names. Runs inside build:guide and dev:guide.\n' +
      'With --watch, runs the command after -- (dev:guide: properdocs serve) and redraws as chapters change until it exits,\n' +
      "and serves Stoat on its dev port for the guide's embeds.",
    options: { watch: { type: 'boolean', description: 'keep figures current while the command after the flags runs' } },
    passthrough: true,
  });
  if (values.watch && rest.length === 0) {
    console.error('guide-figures: --watch needs a command to run, e.g. --watch -- uv run properdocs serve');
    process.exit(2);
  }
  const state = { server: undefined, watching: false };
  try {
    if (values.watch) state.server = await openEmbedServer();
    const failed = await drawPass(state);
    if (!values.watch) process.exitCode = failed > 0 ? 1 : 0;
    else process.exitCode = await watchWhile(rest, state);
  } finally {
    await state.server?.close();
  }
}

await main();
