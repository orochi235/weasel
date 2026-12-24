import { createPart } from '@weasel-js/registry';

const loadsOf = createPart((image: HTMLImageElement) => {
  const loads = { count: 0 };
  image.addEventListener('load', () => { loads.count++; }, { capture: true });
  return loads;
});

/** How many loads `image` has finished since this was first asked of it. */
export function imageLoadCount(image: HTMLImageElement): number {
  return loadsOf(image).count;
}
