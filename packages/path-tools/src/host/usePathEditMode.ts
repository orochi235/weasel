import { DEFAULT_MODES, type ModeDefinition, type ModeMachine, type ReadonlyModeRegistry } from '@weasel-js/modes';
import { useModeMachine, type ModeMachineHost } from '@weasel-js/modes/react';
import { useLatest } from '@weasel-js/react';
import { createEmitter } from '@weasel-js/registry';
import { useLayoutEffect, useMemo, useState } from 'react';
import { createMachinePathEditHost, type MachinePathEditHostOptions } from './createMachinePathEditHost';
import type { PathEditStore } from './createPathEditHost';

/** Options for {@link usePathEditMode}. `editable` and `journalSoftModes` are read as of the last
 *  render; the rest as the component mounts. */
export interface UsePathEditModeOptions extends MachinePathEditHostOptions {
  /** The path open at the start, in the path-edit mode. Default none, in normal mode. */
  id?: string | null;
  /** The modes the machine holds. Default `@weasel-js/modes`' `DEFAULT_MODES`. */
  definitions?: readonly ModeDefinition[];
  /** Whether a soft mode keeps its edits in a journal of its own until it closes, as
   *  `createModeMachine`'s option. Default true. */
  journalSoftModes?: () => boolean;
}

/** What `<SceneCanvas>` takes for path edit as a mode, `modes` and `pathEdit`, and the machine
 *  under them. */
export interface PathEditMode {
  machine: ModeMachine;
  modes: ReadonlyModeRegistry;
  pathEdit: PathEditStore;
}

/**
 * A mode machine on `scene`'s history (`useModeMachine`), and a path-edit host driving its
 * path-edit mode, so a path's edits undo as the mode says. It opens in the path-edit mode on `id`
 * when given one.
 */
export function usePathEditMode(scene: ModeMachineHost, opts: UsePathEditModeOptions = {}): PathEditMode {
  const latest = useLatest(opts);
  const [mount] = useState(() => opts);
  const { mode = 'path-edit', id, anchors, definitions = DEFAULT_MODES } = mount;
  const machine = useModeMachine(scene, {
    modes: definitions,
    ...(id != null ? { initial: mode, initialTargetId: id } : {}),
    journalSoftModes: () => latest.current.journalSoftModes?.() ?? true,
  });
  const [made, judged, toldRef] = useMemo(() => {
    const host = createMachinePathEditHost(machine, {
      mode,
      ...(anchors ? { anchors } : {}),
      editable: (path) => latest.current.editable?.(path) ?? true,
    });
    const rejudged = createEmitter();
    const pathEdit: PathEditStore = {
      ...host,
      subscribe(listener) {
        const off = host.subscribe(listener);
        const offJudged = rejudged.subscribe(listener);
        return () => { off(); offJudged(); };
      },
    };
    // The open path as subscribers were last told of it; unset until the first layout effect.
    const told: { current: string | null | undefined } = { current: undefined };
    return [{ machine, modes: machine.registry, pathEdit }, rejudged, told] as const;
  }, [machine, mode, anchors, latest]);
  // Every notification tells subscribers the path open then, renders between or not.
  useLayoutEffect(() => made.pathEdit.subscribe(() => {
    if (toldRef.current !== undefined) toldRef.current = made.pathEdit.editingId();
  }), [made, toldRef]);
  // A new `editable` can open or close the path with no mode switch to say so.
  useLayoutEffect(() => {
    const now = made.pathEdit.editingId();
    if (toldRef.current !== undefined && now !== toldRef.current) judged.emit();
    toldRef.current = now;
  });
  return made;
}
