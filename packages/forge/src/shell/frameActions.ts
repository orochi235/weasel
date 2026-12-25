import type { ConfigActionContext } from '@weasel-js/labkit/config';

/**
 * Where the action buttons of one story's rebuilt schema send their presses: the frame of the trial pressing one. A
 * press made while that frame cannot take it (out of view, reloading, or between its `ready` and `init`) is held by the
 * view and sent in order once the frame has its `init`, as a story in the document always runs one; it is dropped when
 * the story faults before rendering, or the view unmounts or moves to another story.
 */
export interface FrameActions {
  run(path: string, ctx: ConfigActionContext): void;
  /** Sends the presses made with the trial writer `setConfig` to `send` until the returned release runs. */
  attach(setConfig: ConfigActionContext['setConfig'], send: (path: string) => void): () => void;
}

/** A press is matched to its trial by the writer the panel hands the action, which is the trial's own `setConfig`. */
export function createFrameActions(): FrameActions {
  const frames = new Map<ConfigActionContext['setConfig'], (path: string) => void>();
  return {
    run(path, ctx) {
      frames.get(ctx.setConfig)?.(path);
    },
    attach(setConfig, send) {
      frames.set(setConfig, send);
      return () => {
        if (frames.get(setConfig) === send) frames.delete(setConfig);
      };
    },
  };
}
