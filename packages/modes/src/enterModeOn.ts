import type { ModeMachine } from './machine';
import { isRestingMode } from './modeDefinition';

/**
 * Whether `enterModeOn` would change anything: not while a strict mode keeps its transaction, nor
 * with the machine already in `modeId` on `targetId`, nor from normal to normal. Throws on an unknown mode id.
 */
export function canEnterModeOn(machine: ModeMachine, modeId: string, targetId: string): boolean {
  const wanted = machine.registry.byId(modeId);
  const current = machine.registry.current();
  if (isRestingMode(current.id)) return !isRestingMode(wanted.id);
  return current.kind === 'soft' && !(current.id === modeId && machine.getActiveTargetId() === targetId);
}

/** How many soft modes `enterModeOn` leaves before it stops: a listener that opens one each time it hears normal would
 *  otherwise keep it leaving forever. */
const LEAVES = 4;

/**
 * Put the machine in `modeId` on `targetId`, from whatever it is in. Already
 * in `modeId` on `targetId` changes nothing; any other soft mode, on this
 * target or another, is left for the new one; a strict mode keeps its
 * transaction. An unknown `modeId` throws and leaves the open mode as it was.
 *
 * Leaving a mode tells the registry's subscribers, and one may open a mode in
 * turn. The same rule judges what it opened: the mode asked for, or a strict
 * mode, stays; another soft mode is left too. A subscriber that keeps opening
 * one ends in `enterMode`'s throw.
 */
export function enterModeOn(machine: ModeMachine, modeId: string, targetId: string): void {
  for (let left = 0; canEnterModeOn(machine, modeId, targetId); left++) {
    if (isRestingMode(machine.registry.current().id) || left === LEAVES) {
      machine.enterMode(modeId, { targetId });
      return;
    }
    machine.exitMode();
  }
}
