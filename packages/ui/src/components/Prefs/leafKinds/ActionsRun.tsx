import type { ReactNode } from 'react';
import { drawsBarForm, type ControlForm } from '../../ActionButton/controlForm';
import { useRun } from '../../Run';
import bar from '../../Bar/Bar.module.css';
import prefs from '../Prefs.module.css';

/** The buttons one leaf draws, laid out for where they sit: along a bar's own run, or one under another in the menu a
 *  bar's overflow opens and in a form's row. */
export function ActionsRun({ form, children }: { form: ControlForm; children: ReactNode }) {
  const { orientation } = useRun();
  if (!drawsBarForm(form)) return <span className={prefs.actionRows}>{children}</span>;
  return <span className={bar.actions} data-orientation={form === 'menu' ? 'vertical' : orientation}>{children}</span>;
}
