/** One lookup over both homes of a program's source: the registered programs, and the live paint kinds' own. */

import { paintDrawKindRegistry } from '../paintKinds';
import { declaredPrograms, type ProgramKey } from './kindPrograms';
import { getProgramSource, programSourceRegistry, type ProgramSource } from './registerProgram';

/** Finds the source of a program by its key. */
export type ProgramSourceLookup = (key: ProgramKey) => ProgramSource | null;

/** The source `key` names now: the live registration's, for a paint kind's program. */
export const programSourceOf: ProgramSourceLookup = (key) => {
  if (typeof key === 'string') return getProgramSource(key);
  const kind = paintDrawKindRegistry.get(key.kind);
  return (kind && declaredPrograms(kind).get(key.id)?.source) ?? null;
};

/** Moves whenever {@link programSourceOf} may answer differently. */
export const programSourcesVersion = (): number => programSourceRegistry.getVersion() + paintDrawKindRegistry.getVersion();

/** Run `listener` after each change {@link programSourcesVersion} counts. Returns the unsubscribe. */
export function subscribeProgramSources(listener: () => void): () => void {
  const offs = [programSourceRegistry.subscribe(listener), paintDrawKindRegistry.subscribe(listener)];
  return () => { for (const off of offs) off(); };
}
