import { chromium } from '@playwright/test';
import ports from '../../../scripts/dev-ports.json' with { type: 'json' };
import { readArgs, refuse } from './cli.mjs';
import { smokeStory, smokeTrial } from './stories.mjs';
import { pollUntil, readTrialSaved } from './trialSaved.mjs';

const USAGE = `Headless check of the forge dev app.
usage: node apps/forge/e2e/smoke.mjs [url] [screenshot] [--profile=<dir>] [--expect-persisted]
A url must open the ${smokeStory} story (Counter): the script reads and clicks its button.
A second run with the same --profile and --expect-persisted checks that the trial survived a relaunch.`;

const { values, positionals } = readArgs(process.argv.slice(2), USAGE, {
  options: { profile: { type: 'string' }, 'expect-persisted': { type: 'boolean' } },
  maxPositionals: 2,
});
const [url = `http://[::1]:${ports.forge}/#/${smokeStory}`, shot = 'forge-smoke.png'] = positionals;
const { profile } = values;
const persisted = values['expect-persisted'] === true;
if (persisted && !profile) refuse('--expect-persisted needs the --profile the first run saved its trial in', USAGE);
const viewport = { width: 1280, height: 800 };
/** The lab forge's Workshop stores its records under when not given a `storageKey`, as apps/forge leaves it. */
const FORGE_STORAGE_KEY = 'weaselforge';

let browser;
let context;
const errors = [];

const total = persisted ? 2 : 5;
let step = 0;
const done = (what) => console.log(`${++step}/${total} ${what}`);

try {
  if (profile) {
    context = await chromium.launchPersistentContext(profile, { headless: true, viewport });
  } else {
    browser = await chromium.launch({ headless: true });
    context = await browser.newContext({ viewport });
  }
  const page = context.pages()[0] ?? (await context.newPage());
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url);
  // The story renders in the page, inside its trial's host element. A restored profile can hold other trials beside
  // it, in any order, so the trial is found by its title rather than its place.
  const trial = page.getByRole('region', { name: `Trial ${smokeTrial}`, exact: true });
  const frame = trial.locator('.fg-story[data-fg-host]');
  // Names match exactly: a substring match would take "taps: 10" for "taps: 1".
  const button = (name) => frame.getByRole('button', { name, exact: true });
  if (persisted) {
    await button('taps: 1').waitFor({ timeout: 15000 });
    done('config and state survived a relaunch');
  } else {
    await button('clicks: 0').waitFor({ timeout: 15000 });
    done('host rendered the story');
    await button('clicks: 0').click();
    await button('clicks: 1').waitFor();
    done('story state round-tripped');
    await trial.getByRole('textbox').first().fill('taps');
    await button('taps: 1').waitFor();
    done('control reached the story');
    // labkit writes records on a debounce; closing before the write lands loses them. The key is the whole of it,
    // lab prefix included (labkit's labPrefix + trialRecord), so another lab's record of the same trial can't answer.
    const id = await frame.getAttribute('data-fg-host');
    const want = { key: `lk:${encodeURIComponent(FORGE_STORAGE_KEY)}:trial:${encodeURIComponent(id)}`, label: 'taps', n: 1 };
    if (!(await pollUntil(() => page.evaluate(readTrialSaved, want), { timeout: 5000, every: 100 }))) {
      throw new Error('the trial record never reached IndexedDB with label "taps" and n = 1');
    }
    done('trial saved to IndexedDB');
  }
  await page.screenshot({ path: shot });
  done(`screenshot written to ${shot}`);
} finally {
  try {
    await context?.close();
  } finally {
    await browser?.close();
  }
  if (errors.length) console.error(errors.join('\n'));
}
if (errors.length) process.exit(1);
