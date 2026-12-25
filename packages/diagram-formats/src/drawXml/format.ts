/** Draw-style XML as a {@link DiagramFormat}. */
import type { DiagramFormat } from '../document';
import { readDrawXml } from './read';
import { writeDrawXml } from './write';

/** Where the doctype starting at `at` ends: past the `>` that closes it outside a quoted string or its internal subset, or
 *  -1 for one that never closes. */
function doctypeEnd(text: string, at: number): number {
  let inSubset = false;
  for (let i = at + '<!DOCTYPE'.length; i < text.length; i++) {
    const ch = text[i]!;
    if (ch === '"' || ch === "'") {
      i = text.indexOf(ch, i + 1);
      if (i < 0) return -1;
    } else if (inSubset && text.startsWith('<!--', i)) {
      i = text.indexOf('-->', i + 4);
      if (i < 0) return -1;
      i += 2;
    } else if (ch === '[') inSubset = true;
    else if (ch === ']') inSubset = false;
    else if (ch === '>' && !inSubset) return i + 1;
  }
  return -1;
}

/** Where what stands before the root element ends: any XML declaration, doctype, comments, and processing instructions. */
function prologEnd(text: string): number {
  let at = 0;
  for (;;) {
    while (at < text.length && /\s/.test(text[at]!)) at++;
    const past = (open: string, close: string): number => {
      const i = text.indexOf(close, at + open.length);
      return i < 0 ? -1 : i + close.length;
    };
    const end = text.startsWith('<?', at) ? past('<?', '?>')
      : text.startsWith('<!--', at) ? past('<!--', '-->')
        : text.startsWith('<!DOCTYPE', at) ? doctypeEnd(text, at)
          : at;
    if (end === at || end < 0) return end;
    at = end;
  }
}

/** The root element's opening. */
const ROOT = /^<(mxfile|mxGraphModel)[\s/>]/;

/** Whether `text` is a draw-style XML file: its root element, past what may stand before it. */
function isDrawXml(text: string): boolean {
  const at = prologEnd(text);
  return at >= 0 && ROOT.test(text.slice(at, at + 16));
}

/**
 * Draw-style XML: a page per `<diagram>`, each a graph model of cells with
 * geometry, written out or compressed. Recognized by its root element, since
 * `.xml` names many formats.
 */
export const DIAGRAM_DRAW_XML: DiagramFormat = {
  id: 'draw-xml',
  name: 'Draw-style XML',
  extensions: ['.drawio', '.xml'],
  detect: isDrawXml,
  read: readDrawXml,
  write: writeDrawXml,
  kinds: ['graph'],
};
