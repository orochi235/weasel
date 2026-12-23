import type { ModeMachine } from './machine';

/**
 * Whether `enterModeOn` would change anything: not while a strict mode keeps its transaction, nor
 * with the machine already in `modeId` on `targetId`, nor from normal to normal. Throws on an unknown mode id.
 */
export function canEnterModeOn(machine: ModeMachine, modeId: string, targetId: string): boolean {
  const wanted = machine.registry.byId(modeId);
  const current = machine.registry.current();
  if (current.id === 'normal') return wanted.id !== 'normal';
  return current.kind === 'soft' && !(current.id === modeId && machine.getActiveTargetId() === targetId);
}

/**
 * Put the machine in `modeId` on `targetId`, from whatever it is in. Already
 * in `modeId` on `targetId` changes nothing; any other soft mode, on this
 * target or another, is left for the new one; a strict mode keeps its
 * transaction. An unknown `modeId` throws and leaves the open mode as it was.
 */
export function enterModeOn(machine: ModeMachine, modeId: string, targetId: string): void {
  if (!canEnterModeOn(machine, modeId, targetId)) return;
  // `enterMode` throws while a mode is active.
  if (machine.registry.current().id !== 'normal') machine.exitMode();
  machine.enterMode(modeId, { targetId });
}
