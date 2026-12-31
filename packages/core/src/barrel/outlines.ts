/**
 * Part of the `@weasel-js/core` barrel. Stroking a path into a region, and telling the user when a conversion fails.
 *
 * @packageDocumentation
 */

export { strokePartsOfLocal, strokeRegion, strokeRegionOfLocal, type StrokePart, type StrokeRegionOptions } from '../domains/paths/strokeRegion';
export { warnUser, warnOutlines } from '../interactions/actions/depTypes/notices';
export { useNotices } from '../interactions/actions/depTypes/useNotices';
export type { NoticesDep, NoticeOptions } from '../interactions/actions/depTypes/notices';
