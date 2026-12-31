import type { ReactNode } from 'react';
import { useRun, type Orientation } from '../../Run';
import s from '../Bar.module.css';
import t from './barTurn.module.css';
import { useTurnToFit } from '../fold/useTurnToFit';

/** The props a cell of words on a bar's line puts on its element. */
export interface BarCellAttrs {
  className: string;
  'data-orientation': Orientation;
  'data-turned': '' | undefined;
  'data-disabled': '' | undefined;
  ref: (el: HTMLElement | null) => void;
}

/**
 * How a cell holding words lays out on a bar's line: across it, or down a vertical bar stacked and upright, turned to
 * read along the bar where it is too wide for it (`useTurnToFit`). Every such cell takes these, so words drawn anywhere
 * on a bar, a field's name, a label leaf's words or the bar's lead, read the same way. Returns the props for a cell of
 * `className`; `disabled` marks the cell itself held, which dims a field's name. A cell of the bar's own, outside the
 * run it hands its cells, passes the bar's `orientation`.
 */
export function useBarCell(own?: Orientation): (className: string, disabled?: boolean) => BarCellAttrs {
  const run = useRun().orientation;
  const orientation = own ?? run;
  const turn = useTurnToFit(orientation === 'vertical', s.bar);
  return (className, disabled) => ({
    className: turn.turned ? `${className} ${t.turned}` : className,
    'data-orientation': orientation,
    'data-turned': turn.turned ? '' : undefined,
    'data-disabled': disabled ? '' : undefined,
    ref: turn.ref,
  });
}

/** A field's cell on a bar's line, by {@link useBarCell}: words and the control they name, for a renderer of its own. */
export function BarCell({ className = s.field, disabled, children }: { className?: string; disabled?: boolean; children: ReactNode }) {
  const cell = useBarCell();
  return <span {...cell(className, disabled)}>{children}</span>;
}
