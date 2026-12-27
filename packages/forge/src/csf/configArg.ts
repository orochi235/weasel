import { isConfigSegment } from '../configSegment';
import { isForgePath } from '../story/forgeKeys';

/** Whether a story's arg can live in its trial's config: a key a path names, and none forge keeps for itself. An arg
 *  that cannot renders from the story's own args and has no control. */
export const isConfigArg = (key: string): boolean => isConfigSegment(key) && !isForgePath(key);
