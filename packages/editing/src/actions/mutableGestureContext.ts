/** An action's writable context, passed as read-only to its behaviors. */
export type MutableGestureContext<T> = { -readonly [K in keyof T]: T[K] };
