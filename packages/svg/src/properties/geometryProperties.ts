/** The geometry an element takes from CSS and from attributes of the same names, and which properties are read past the cascade. */

const BOX = ['x', 'y', 'width', 'height'] as const;
/** The geometry each element takes from CSS (SVG 2, "Geometry properties"). */
export const CSS_GEOMETRY: Readonly<Record<string, readonly string[]>> = {
  rect: [...BOX, 'rx', 'ry'], svg: BOX, image: BOX, use: BOX, circle: ['cx', 'cy', 'r'], ellipse: ['cx', 'cy', 'rx', 'ry'], path: ['d'],
};

/** The properties whose attribute is read outside the cascade, wherever it holds nothing for one: geometry and `transform`. */
export const READ_PAST_CASCADE: ReadonlySet<string> = new Set(['transform', ...Object.values(CSS_GEOMETRY).flat()]);
