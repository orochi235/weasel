/** The config group every story schema gains, holding the trial's pins. A story never sees it. */
export const GLOBALS_KEY = '$globals';

/** The config key forge once kept a paused playhead under; a saved config may still hold it, so a story never sees it. */
export const PLAYHEAD_KEY = '$playhead';

/** A top-level config key forge owns. */
export type ForgeKey = typeof GLOBALS_KEY | typeof PLAYHEAD_KEY;

/** Config keys forge owns: a story neither declares, sees, nor writes them. */
export const FORGE_KEYS: ReadonlySet<string> = new Set<ForgeKey>([GLOBALS_KEY, PLAYHEAD_KEY]);

/** Whether a config path lies under a key forge owns. */
export const isForgePath = (path: string): boolean => FORGE_KEYS.has(path.split('.')[0]!);
