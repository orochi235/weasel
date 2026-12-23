import { createPart } from '@weasel-js/registry';

let generation = 0;

export function imageLoadGeneration(): number {
  return generation;
}

const loadsOf = createPart((image: HTMLImageElement) => {
  const loads = { count: 0 };
  image.addEventListener('load', () => {
    loads.count++;
    generation++;
  }, { capture: true });
  return loads;
});

export function imageLoadCount(image: HTMLImageElement): number {
  return loadsOf(image).count;
}
