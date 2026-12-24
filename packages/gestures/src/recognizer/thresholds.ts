/**
 * The times and distances that tell one pointer gesture from another. The
 * drag threshold sits with its helper in `ui/dragThreshold.ts`.
 */

/** How long a touch or pen press is held before it fires `longPress`, in ms. */
export const LONG_PRESS_MS = 500;

/** Two clicks make a double click when less than this long apart, in ms: the
 *  upper end of OS double-click settings. */
export const DOUBLE_CLICK_MAX_MS = 600;

/** Two clicks make a double click when they land less than this far apart, in
 *  CSS pixels: the drift of a real mouse or trackpad between them. */
export const DOUBLE_CLICK_MAX_PX = 8;

/** How far, in CSS pixels, a finger or the centroid of a multitouch gesture
 *  may travel before the gesture stops being a tap. */
export const TAP_THRESHOLD_PX = 8;
