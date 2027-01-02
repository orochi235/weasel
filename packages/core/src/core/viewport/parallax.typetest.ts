import { rectFromPlane, rectToPlane } from './parallax';

const map = { scale: { x: 2, y: 2 }, offset: { x: 5, y: 5 } };
const rect = { x: 0, y: 0, width: 10, height: 10, tag: 'handle' } as const;
const toPlane = rectToPlane(map, rect);
const fromPlane = rectFromPlane(map, rect);

void (toPlane.tag satisfies 'handle');
void (fromPlane.tag satisfies 'handle');
// @ts-expect-error Mapping changes the origin.
void (toPlane.x satisfies 0);
// @ts-expect-error Mapping changes rectangle dimensions.
void (fromPlane.width satisfies 10);
