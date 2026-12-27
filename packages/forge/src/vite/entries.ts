/**
 * The workshop page's entry module. `stories` are the globs, shown when they match nothing. Only a dev server takes
 * captures and lists issues, so a built workshop is given neither route.
 */
export function shellEntry(base: string, stories: readonly string[], serving: boolean): string {
  const routes = serving ? `  captureBase: ${JSON.stringify(base)},\n  issuesBase: ${JSON.stringify(base)},\n` : '';
  return `import { followEdits, mountWorkshop } from '@weasel-js/forge/shell';
import '@weasel-js/labkit/styles.css';
import '@weasel-js/forge/shell.css';
import index from 'virtual:forge/index.js';
import importers from 'virtual:forge/importers.js';
import config from 'virtual:forge/shell-config.js';
import setup from 'virtual:forge/frame-config.js';

const workshop = mountWorkshop({
  index,
  importers,
  setup,
  config,
  frameUrl: ${JSON.stringify(`${base}frame.html`)},
${routes}  stories: ${JSON.stringify(stories)},
});
const edits = followEdits(import.meta.hot, workshop);
import.meta.hot?.dispose(() => {
  edits.dispose();
  workshop.unmount();
});
// Read from source on first request, so the graph costs nothing until the page is up.
import('virtual:forge/deps.js').then((m) => edits.dependencies(m.default));
import.meta.hot?.accept('virtual:forge/importers.js', (next) => edits.importers(next?.default, next?.revision));
`;
}

/** A frame document's entry module. `styles` are absolute paths to the stylesheets frames alone load. */
export function frameEntry(styles: readonly string[]): string {
  return `import { mountFrame } from '@weasel-js/forge/frame';
import '@weasel-js/forge/frame.css';
${styles.map((path) => `import ${JSON.stringify(path)};\n`).join('')}import index from 'virtual:forge/index.js';
import importers from 'virtual:forge/importers.js';
import setup from 'virtual:forge/frame-config.js';

mountFrame({ index, importers, setup });
// The importers module is shared with the workshop page, which accepts a story edit in place and loads again each
// frame showing an edited story; accepted here too, or the edit would dead-end and reload every page.
import.meta.hot?.accept('virtual:forge/importers.js', () => {});
`;
}
