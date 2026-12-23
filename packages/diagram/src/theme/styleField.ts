/** A color on a shape or connector that the author can set by hand, and a theme then leaves alone.
 *  On a connector, `text` is its label's color. */
export type StyleField = 'fill' | 'stroke' | 'text';

/** A part of a shape's or connector's text face the author can set by hand, which a theme then
 *  leaves alone. Kept apart from {@link StyleField}, so choosing a role, which hands back the
 *  colors, keeps it. */
export type FontField = 'size';

/** A part of a shape's or connector's line the author can set by hand, which a theme then leaves
 *  alone: its width and its dash, and on a connector its end markers, where having none counts as
 *  set, and its trim. A shape has no ends, and ignores those three. */
export type LineField = 'width' | 'dash' | 'markerStart' | 'markerEnd' | 'trim';

/** A body's header color the author can set by hand, which a theme then leaves alone: its band
 *  (`header`) and its text (`headerText`). */
export type BandField = 'header' | 'headerText';
