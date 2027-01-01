import type { ProgramSource } from './registerProgram';

/** A source waiting for a lost context to come back before it compiles, and whoever awaits it. */
export interface DeferredCompile {
  src: ProgramSource;
  wait?: { promise: Promise<void>; resolve: () => void; reject: (error: unknown) => void };
}

export function deferredWait(): NonNullable<DeferredCompile['wait']> {
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<void>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
