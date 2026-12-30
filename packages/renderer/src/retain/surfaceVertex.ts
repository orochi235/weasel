import { createPart } from '@weasel-js/registry';
import type { DrawCommand } from '../DrawCommand';
import { isOwnComposite } from '../effects/compositeOp';
import { programHasOwnVertex, type ProgramLookup } from '../paintedBounds';
import { getProgramSource, programSourceRegistry } from '../shaders/registerProgram';

interface Verdict { epoch: number; version: number; holds: boolean }
type Memo = WeakMap<readonly DrawCommand[], Verdict>;
const memos = createPart((_lookup: ProgramLookup): { inside: Memo; outside: Memo } =>
  ({ inside: new WeakMap(), outside: new WeakMap() }));

/** A vertex stage can place geometry relative to the viewport of its group's own buffer. */
export function holdsSurfaceVertex(
  commands: readonly DrawCommand[], inside: boolean, lookup: ProgramLookup = getProgramSource, epoch = 0,
): boolean {
  const memo = inside ? memos(lookup).inside : memos(lookup).outside;
  const version = programSourceRegistry.getVersion();
  const known = memo.get(commands);
  if (known?.epoch === epoch && known.version === version) return known.holds;
  const holds = commands.some((cmd) => {
    if (cmd.kind === 'group') {
      const owns = cmd.isolate === true || isOwnComposite(cmd.composite) || !!cmd.effects?.length;
      return holdsSurfaceVertex(cmd.children, inside || owns, lookup, epoch);
    }
    if (!inside || cmd.kind !== 'shader') return false;
    const source = lookup(cmd.program.id);
    return source !== null && programHasOwnVertex(source);
  });
  memo.set(commands, { epoch, version, holds });
  return holds;
}
