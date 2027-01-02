import type { Clip, LinePoint, TextLine } from './runTextLines';

const ELLIPSIS = '…';
const EDGE = 0.5;

interface Fragment {
  node: Text;
  line: TextLine;
  clip: Clip;
  point: LinePoint;
  measureEllipsis: () => number;
  shown: TextLine[];
}

interface Glyph {
  from: number;
  end: number;
  left: number;
  right: number;
}

const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;

function glyphsOf({ node, line, point }: Fragment, range: Range): Glyph[] {
  const origin = point(0, 0);
  const x = point(1, 0);
  const y = point(0, 1);
  const a = x.x - origin.x;
  const b = x.y - origin.y;
  const c = y.x - origin.x;
  const d = y.y - origin.y;
  const det = Math.abs(a * d - b * c);
  const inlineX = Math.abs(d) / det;
  const inlineY = Math.abs(b) / det;
  const blockX = Math.abs(c) / det;
  const blockY = Math.abs(a) / det;
  const axisDet = inlineX * blockY - inlineY * blockX;
  const width = (rect: DOMRect, from: number): number => {
    if (Math.abs(axisDet) > 0.01) return (rect.width * blockY - rect.height * blockX) / axisDet;
    // Around a diagonal rotation the AABB loses the distinction between width and height.
    range.setEnd(node, from);
    const caret = range.getBoundingClientRect();
    return inlineX > inlineY ? (rect.width - caret.width) / inlineX : (rect.height - caret.height) / inlineY;
  };
  const out: Glyph[] = [];
  const pieces = segmenter?.segment(line.data) ?? line.data;
  let from = line.from;
  for (const piece of pieces) {
    const end = from + (typeof piece === 'string' ? piece.length : piece.segment.length);
    range.setStart(node, from);
    range.setEnd(node, end);
    const r = range.getBoundingClientRect();
    if (r.width > 0 || r.height > 0) {
      const center = point(r.left + r.width / 2, r.top + r.height / 2).x;
      const half = Math.max(0, width(r, from)) / 2;
      out.push({ from, end, left: center - half, right: center + half });
    }
    from = end;
  }
  return out;
}

function rowY({ line, clip, point }: Fragment): number {
  const { rect } = line;
  return point(rect.left + rect.width / 2, rect.top + rect.height / 2).y - clip.top;
}

export function clipTextRows(fragments: readonly Fragment[], range: Range): void {
  const blocks = new Map<HTMLElement, { y: number; parts: Fragment[] }[]>();
  for (const fragment of fragments) {
    const { box } = fragment.clip;
    let rows = blocks.get(box);
    if (rows === undefined) {
      rows = [];
      blocks.set(box, rows);
    }
    const y = rowY(fragment);
    const lineHeight = Number.parseFloat(getComputedStyle(box).lineHeight) || Number.parseFloat(getComputedStyle(box).fontSize) || 16;
    const row = rows.find((candidate) => Math.abs(candidate.y - y) < lineHeight / 2);
    if (row === undefined) rows.push({ y, parts: [fragment] });
    else row.parts.push(fragment);
  }
  for (const rows of blocks.values()) for (const { parts } of rows) clipRow(parts, range);
}

function clipRow(parts: readonly Fragment[], range: Range): void {
  const { clip } = parts[0]!;
  const measured = parts.map((part) => ({ part, glyphs: glyphsOf(part, range) }));
  const content = clip.ellipsis;
  const visualEnd = (g: Glyph) => clip.rtl ? -g.left : g.right;
  const overflows = (g: Glyph, bounds: NonNullable<Clip['ellipsis']>) =>
    clip.rtl ? g.left < bounds.left - EDGE : g.right > bounds.right + EDGE;
  const fits = (g: Glyph, bounds: NonNullable<Clip['ellipsis']>, room = 0) =>
    g.left >= bounds.left + (clip.rtl ? room : 0) - EDGE && g.right <= bounds.right - (clip.rtl ? 0 : room) + EDGE;
  let owner: Fragment | undefined;
  let room = 0;
  let cut = Infinity;
  if (content !== null && measured.some(({ glyphs }) => glyphs.some((g) => overflows(g, content)))) {
    let edge = -Infinity;
    for (const { part, glyphs } of measured) {
      if (!glyphs.some((g) => fits(g, content) && visualEnd(g) > edge)) continue;
      const reserved = part.measureEllipsis();
      for (const g of glyphs) {
        if (!fits(g, content, reserved) || visualEnd(g) <= edge) continue;
        edge = visualEnd(g);
        owner = part;
        room = reserved;
      }
    }
    cut = edge;
    if (owner === undefined) {
      owner = parts[0]!;
      room = owner.measureEllipsis();
    }
  }

  const visible = (g: Glyph, clip: Clip) => fits(g, clip) && visualEnd(g) <= cut + EDGE;
  let last: TextLine | undefined;
  let end = -Infinity;
  for (const { part, glyphs } of measured) {
    if (glyphs.every((g) => visible(g, part.clip)) && owner !== part) {
      part.shown.push(part.line);
      continue;
    }
    let piece: Glyph | undefined;
    const flush = (current: Glyph): void => {
      const line = drawPiece(part, current);
      part.shown.push(line);
      if (part === owner && visualEnd(current) > end) {
        end = visualEnd(current);
        last = line;
      }
    };
    for (const g of glyphs) {
      const show = visible(g, part.clip);
      if (!show || (piece && piece.end !== g.from)) {
        if (piece) flush(piece);
        piece = undefined;
      }
      if (show) {
        piece = piece ? { ...piece, end: g.end, left: Math.min(piece.left, g.left), right: Math.max(piece.right, g.right) } : g;
      }
    }
    if (piece) flush(piece);
  }
  if (owner === undefined || content === null || room > content.right - content.left + EDGE) return;
  const x = cut === -Infinity ? (clip.rtl ? content.right : content.left) : clip.rtl ? -cut : cut;
  const sign = clip.rtl ? -1 : 1;
  const edge = x + sign * room;
  if (Math.min(x, edge) < owner.clip.left - EDGE || Math.max(x, edge) > owner.clip.right + EDGE) return;
  if (last?.center && Math.abs(end - cut) <= EDGE) {
    last.data += ELLIPSIS;
    last.direction = clip.rtl ? 'rtl' : 'ltr';
    last.center.x += sign * room / 2;
  } else {
    owner.shown.push({
      ...owner.line, data: ELLIPSIS, kept: 0,
      center: { x: x + sign * room / 2, y: owner.clip.top + rowY(owner) },
    });
  }
}

function drawPiece({ line, node, point }: Fragment, glyph: Glyph): TextLine {
  const { from, end, left, right } = glyph;
  const { rect } = line;
  return {
    ...line, data: node.data.slice(from, end), from, kept: end - from,
    center: { x: (left + right) / 2, y: point(rect.left + rect.width / 2, rect.top + rect.height / 2).y },
  };
}
