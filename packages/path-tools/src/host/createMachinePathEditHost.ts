import { enterModeOn, type ModeMachine } from '@weasel-js/modes';
import { createPathEditHost, type PathEditHostOptions, type PathEditStore } from './createPathEditHost';

/** Options for {@link createMachinePathEditHost}. */
export type MachinePathEditHostOptions = Pick<PathEditHostOptions, 'mode' | 'anchors' | 'editable'>;

/**
 * A mode machine's path-edit mode as a path-edit host: the path being edited is the mode's target,
 * so opening or closing a path enters or leaves the mode, keeping its edits whether it is soft or
 * strict. The mode can sit on a node `editable`
 * says has no anchors, and then no path is open. The host owns the anchor selection.
 */
export function createMachinePathEditHost(machine: ModeMachine, opts: MachinePathEditHostOptions = {}): PathEditStore {
  const { mode = 'path-edit' } = opts;
  return createPathEditHost({
    ...opts,
    modes: machine.registry,
    mode,
    target: {
      get: () => machine.getActiveTargetId(),
      open: (id) => enterModeOn(machine, mode, id),
      // Whatever kind the mode is: a soft one exits, a strict one commits.
      close: () => machine.leaveMode(),
    },
  });
}
