import type { SweepOptions } from './sweep';

declare function acceptsBinding(binding: NonNullable<SweepOptions<string>['binding']>): void;

acceptsBinding({ kind: 'drag' });
acceptsBinding([{ spec: { kind: 'pointerDown' } }]);
// @ts-expect-error A hover has no held pointer press.
acceptsBinding({ kind: 'hover' });
// @ts-expect-error Wrapping a hover with binding options does not give it a press.
acceptsBinding([{ spec: { kind: 'hover' } }]);
