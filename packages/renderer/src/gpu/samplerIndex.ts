/** Throw for an index outside a sampler of `size` elements, which on WebGL would write another sampler's unit. */
export function checkSamplerIndex(name: string, index: number, size: number): void {
  if (Number.isInteger(index) && index >= 0 && index < size) return;
  throw new RangeError(`weasel: setTexture('${name}', …, ${index}) is outside the sampler's ${size} element(s)`);
}

/** A sampler uniform's name split into the sampler and the element a bracketed name picks: `u_layers[1]` is
 *  element 1 of `u_layers`. Both backends read a `setTexture` name through this. */
export function samplerSlot(name: string): { base: string; element?: number } {
  const match = /^(.*)\[(\d+)\]$/.exec(name);
  return match ? { base: match[1], element: Number(match[2]) } : { base: name };
}
