/** Throw for an index outside a sampler of `size` elements, which on WebGL would write another sampler's unit. */
export function checkSamplerIndex(name: string, index: number, size: number): void {
  if (Number.isInteger(index) && index >= 0 && index < size) return;
  throw new RangeError(`weasel: setTexture('${name}', …, ${index}) is outside the sampler's ${size} element(s)`);
}

export const UNIFORM_INDEX = '0|[1-9]\\d*';
const CANONICAL_INDEX = new RegExp(`^(?:${UNIFORM_INDEX})$`);

/** A sampler uniform's name split into the sampler and the element a bracketed name picks: `u_layers[1]` is
 *  element 1 of `u_layers`. Both backends read a `setTexture` name through this. */
export function samplerSlot(name: string): { base: string; element?: number } {
  const match = /^(.*)\[([^\[\]]*)\]$/.exec(name);
  return match ? { base: match[1], element: CANONICAL_INDEX.test(match[2]) ? Number(match[2]) : NaN } : { base: name };
}

/** Whether a lookup covers this name, including the base and slot-zero spellings of an array. */
export function uniformLookedUp(name: string, lookedUp: (name: string) => boolean): boolean {
  if (lookedUp(name) || lookedUp(`${name}[0]`)) return true;
  for (const part of name.matchAll(/[.[]/g)) {
    const prefix = name.slice(0, part.index);
    if (lookedUp(prefix) || (!prefix.endsWith(']') && lookedUp(`${prefix}[0]`))) return true;
  }
  return false;
}

/** The root of a uniform path, or undefined for a bare name. */
export function pathRoot(name: string): string | undefined {
  return /^([^.[\]]+)[[.]/.exec(name)?.[1];
}
