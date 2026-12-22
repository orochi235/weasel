const loads = new WeakMap<HTMLImageElement, { count: number }>();
let generation = 0;

export function imageLoadGeneration(): number {
  return generation;
}

export function imageLoadCount(image: HTMLImageElement): number {
  let state = loads.get(image);
  if (state === undefined) {
    const watched = { count: 0 };
    image.addEventListener('load', () => {
      watched.count++;
      generation++;
    }, { capture: true });
    loads.set(image, watched);
    state = watched;
  }
  return state.count;
}
