import type { FaultPhase } from '../protocol/messages';

export interface Fault {
  phase: FaultPhase | null;
  message: string;
}

export type LinkStatus =
  | { kind: 'starting' | 'ready' | 'rendered' }
  | {
      kind: 'faulted';
      fault: Fault;
      rendered: boolean;
      /** The story is on screen all the same: what threw was one of its actions. */
      showing: boolean;
      paintedWhileFaulted?: true;
    };

export function hasRendered(status: LinkStatus): boolean {
  return status.kind === 'rendered' || (status.kind === 'faulted' && status.rendered);
}

/** The fault standing where the story should be; null while the link has a story, or is still bringing one up. */
export function storyFault(status: LinkStatus): Fault | null {
  return status.kind === 'faulted' && !status.showing ? status.fault : null;
}

/** Whether the story faulted before it ever rendered, so nothing is there to take a press. */
export function neverStarted(status: LinkStatus): boolean {
  return storyFault(status) !== null && !hasRendered(status);
}
