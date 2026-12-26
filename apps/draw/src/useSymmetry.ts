import { symmetrySpecFor } from '@weasel-js/symmetry';
import { useSymmetrySession, type SymmetrySessionPage } from '@weasel-js/symmetry/react';
import type { AppCommands } from './appCommands';
import type { DrawScene } from './drawDocument';
import { usePrefGroup } from './prefs';

/**
 * Live symmetry, switched by `toggleSymmetry` and off on every load; the axis is a View preference. On, every tool
 * draws into the document's top-level symmetry group, or one made at the center of `page`.
 */
export function useSymmetry(scene: DrawScene, page: SymmetrySessionPage) {
  const [{ axis }] = usePrefGroup('view.symmetry');
  const { controller, held, toggle, hold } = useSymmetrySession(scene as never, symmetrySpecFor(axis), page);
  const commands: Pick<AppCommands, 'symmetryOn' | 'toggleSymmetry'> = { symmetryOn: held !== null, toggleSymmetry: toggle };
  return { contribution: controller.contribution, commands, held, hold };
}
