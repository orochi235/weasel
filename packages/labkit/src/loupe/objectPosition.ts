const horizontal = (token: string) => token === 'left' || token === 'right';
const vertical = (token: string) => token === 'top' || token === 'bottom';
const edge = (token: string) => horizontal(token) || vertical(token);
const far = (token: string) => token === 'right' || token === 'bottom';

const length = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?(px|%)$/i;
const terms = /[+-]?\s*(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?(?:px|%)/gi;

function lengthOf(token: string, room: number): number | undefined {
  if (token === '0') return 0;
  if (length.test(token)) return parseFloat(token) * (token.endsWith('%') ? room / 100 : 1);
  if (!token.startsWith('calc(') || !token.endsWith(')')) return undefined;
  const expression = token.slice(5, -1);
  if (expression.replace(terms, '').trim()) return undefined;
  return (expression.match(terms) ?? []).reduce(
    (sum, term) => sum + (lengthOf(term.replace(/\s/g, ''), room) ?? 0),
    0,
  );
}

function axisOffset(token: string, room: number): number {
  if (edge(token)) return far(token) ? room : 0;
  return lengthOf(token, room) ?? room / 2;
}

function edgeOffset(token: string, offset: string | undefined, room: number): number {
  const delta = offset === undefined ? 0 : (lengthOf(offset, room) ?? 0);
  return far(token) ? room - delta : axisOffset(token, room) + delta;
}

/** Resolve a computed CSS position against the space left on each axis. */
export function objectOffset(
  position: string,
  width: number,
  height: number,
): { x: number; y: number } {
  const tokens = position.trim().split(/\s+(?![^(]*\))/);
  const [first = 'center', second = 'center'] = tokens;
  if (tokens.length <= 2) {
    const [x, y] = vertical(first) || horizontal(second) ? [second, first] : [first, second];
    return { x: axisOffset(x, width), y: axisOffset(y, height) };
  }
  let x = width / 2;
  let y = height / 2;
  for (const [index, token] of tokens.entries()) {
    const offset = tokens.at(index + 1);
    if (horizontal(token)) x = edgeOffset(token, offset, width);
    if (vertical(token)) y = edgeOffset(token, offset, height);
  }
  return { x, y };
}
