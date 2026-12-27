/** Opens a store over a settings file, as a script does that never closes it: `<path> <what it then does>`.
 *  Test-only: `prefsFile.exits.test.ts` runs it. */
import type { PrefGroup } from '@weasel-js/prefs-schema';
import { after } from '@weasel-js/registry';
import { openPrefs, openPrefsSync } from './open';
import { prefsFile } from './prefsFile';
import { GATES, TO_NOW } from './prefsFile.fixture';
import type { PrefsStore } from './store';

const say = (line: string): void => void process.stdout.write(`${line}\n`);
const [path, does] = process.argv.slice(2);
const options = () => ({ layers: [{ name: 'machine', storage: prefsFile(path!) }], migrations: TO_NOW });
const store = (does === 'open' ? await openPrefs(GATES, options()) : openPrefsSync(GATES, options())) as PrefsStore<PrefGroup>;
store.subscribe(() => {});
if (does === 'set') store.set('gates.limit', 6);
say(`max ${store.get('gates.max')}`);
if (does === 'watch') {
  store.subscribe(() => say(`max ${store.get('gates.max')}`));
  // Until it is killed.
  after(600_000, () => {});
}
if (does === 'whenRead') {
  await store.whenRead();
  say(`read ${store.get('gates.max')}`);
}
if (does === 'flush') say(`flushed ${await store.flush()}`);
