import type { DecayLoopOptions } from './useDecayLoop';

const base = { velocity: { vx: 1, vy: 0 }, onTick: () => {} };
const bounds = { viewBounds: { minX: 0 }, boundary: 'stop' } as const;
const point = { x: 0, y: 0 };

void (base satisfies DecayLoopOptions);
void ({ ...base, boundary: bounds.boundary } satisfies DecayLoopOptions);
void ({ ...base, viewBounds: bounds.viewBounds } satisfies DecayLoopOptions);
void ({ ...base, ...bounds, initialPosition: point } satisfies DecayLoopOptions);
void ({ ...base, ...bounds, position: () => point } satisfies DecayLoopOptions);
// @ts-expect-error Bounded options require a position source.
void ({ ...base, ...bounds } satisfies DecayLoopOptions);
