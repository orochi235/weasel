/** The attributes this parser knows that are no property, and what it does with each. */
import { vocabulary } from '@weasel-js/registry';
import { CSS_WIDE_KEYWORDS } from '../properties/properties';

/** A value that leaves a property as it is where nothing sets it, whatever the property. */
export const unset = (value: string): boolean => {
  const word = value.trim().toLowerCase();
  return word === '' || word === 'none' || word === 'normal' || word === 'auto' || CSS_WIDE_KEYWORDS.has(word);
};

const LINK = { inert: 'where a link goes, which is reported of the <a>' } as const;
const NOTE = { inert: 'says something of the file, or to a script or a page, and draws nothing' } as const;
/** The attributes that are no property. */
export const ATTRIBUTES = vocabulary({
  'x': 'read', 'y': 'read', 'width': 'read', 'height': 'read', 'cx': 'read', 'cy': 'read', 'r': 'read', 'rx': 'read', 'ry': 'read',
  'x1': 'read', 'y1': 'read', 'x2': 'read', 'y2': 'read', 'points': 'read', 'd': 'read', 'dx': 'read', 'dy': 'read', 'rotate': 'read',
  'transform': 'read', 'viewBox': 'read', 'href': 'read', 'preserveAspectRatio': 'read', 'pathLength': 'read', 'id': 'read', 'class': 'read',
  'style': 'read', 'gradientUnits': 'read', 'gradientTransform': 'read', 'spreadMethod': 'read',
  'markerWidth': 'read', 'markerHeight': 'read', 'markerUnits': 'read', 'refX': 'read', 'refY': 'read', 'orient': 'read', 'fx': 'read', 'fy': 'read', 'fr': 'read', 'angle': 'read',
  'lang': 'read', 'requiredExtensions': 'read', 'systemLanguage': 'read',
  'textLength': { lost: 'textLength is not read; text is as long as its glyphs', unless: (v) => !(parseFloat(v) > 0) },
  'lengthAdjust': { inert: 'says how textLength, reported, is reached' },
  'target': LINK, 'download': LINK, 'rel': LINK, 'hreflang': LINK, 'type': LINK, 'ping': LINK, 'referrerpolicy': LINK,
  'xmlns': NOTE, 'version': NOTE, 'baseProfile': NOTE, 'contentScriptType': NOTE, 'contentStyleType': NOTE, 'zoomAndPan': NOTE, 'role': NOTE,
  'tabindex': NOTE, 'focusable': NOTE, 'autofocus': NOTE, 'requiredFeatures': NOTE, 'externalResourcesRequired': NOTE, 'name': NOTE, 'title': NOTE,
  'nonce': NOTE, 'crossorigin': NOTE, 'decoding': NOTE, 'loading': NOTE, 'fetchpriority': NOTE, 'slot': NOTE, 'part': NOTE, 'dir': NOTE,
}, { unset });

/** Whether `name` is an attribute `noteDropped` has nothing to say of, so an element that sets only such costs it nothing. */
export const isQuietAttribute = (name: string): boolean =>
  ATTRIBUTES.silent.has(name) || name.includes(':') || name.startsWith('data-') || name.startsWith('aria-') || name.startsWith('on');
