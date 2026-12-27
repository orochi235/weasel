type Empty = Record<never, never>;

/** The `initScratch` option of a drag hook: optional where the default `{}` is a `TScratch`, and required where it
 *  is not. */
export type DragScratchInit<TScratch> = Empty extends TScratch
  ? {
    /** Builds the per-gesture `scratch` value. Defaults to `{}`. */
    initScratch?: () => TScratch;
  }
  : {
    /** Builds the per-gesture `scratch` value. Required, since `{}` is not one. */
    initScratch: () => TScratch;
  };

/** A drag hook's arguments: its options, which may be left out only where {@link DragScratchInit} asks for nothing. */
export type DragHookArgs<TScratch, TOptions> = Empty extends TScratch ? [options?: TOptions] : [options: TOptions];

/** A new gesture's scratch. {@link DragScratchInit} is what makes the `{}` a `TScratch`. */
export function newDragScratch<TScratch>(options: DragScratchInit<TScratch>): TScratch {
  const { initScratch } = options as { initScratch?: () => TScratch };
  return initScratch ? initScratch() : ({} as TScratch);
}
