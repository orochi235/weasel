/** The config group every story schema gains, holding the trial's pins. A story never sees it. */
export const GLOBALS_KEY = '$globals';

/** The config key forge once kept a paused playhead under; a saved config may still hold it, so a story never sees it. */
export const PLAYHEAD_KEY = '$playhead';

/** Config keys forge owns: a story neither declares, sees, nor writes them. `StorySpec` refuses the
 *  same names, spelled out there since a type a package does not export cannot be named in its declarations. */
export const FORGE_KEYS: ReadonlySet<string> = new Set([GLOBALS_KEY, PLAYHEAD_KEY]);

/** Whether a config path lies under a key forge owns. */
export const isForgePath = (path: string): boolean => FORGE_KEYS.has(path.split('.')[0]!);
