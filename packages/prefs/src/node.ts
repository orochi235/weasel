/**
 * @weasel-js/prefs/node — a layer of preferences kept in a JSON file a person
 * can edit. It reads and writes files through `node:fs`, so no browser build
 * can load it.
 *
 * @packageDocumentation
 */
export { prefsFile, type PrefsFileAdapter } from './prefsFile';
