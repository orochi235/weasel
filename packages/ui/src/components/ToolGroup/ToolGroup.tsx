import { Children, type ReactNode } from 'react';
import { useRun } from '../Run';
import { tiling } from '../../tiling';
import { withControlSize, type ControlSizeProps } from '../ControlSize';
import s from './ToolGroup.module.css';
import { holdScope, type HoldProps } from '../Disabled';
import { FormScope } from '../ActionButton/controlForm';

/** Props for {@link ToolGroup}. */
export interface ToolGroupProps extends ControlSizeProps, HoldProps {
  children: ReactNode;
  /** Lays children in a grid this many across, in place of the run's single line. */
  columns?: number;
  /**
   * Optional `data-group` attribute — useful for parents that want to
   * select the group from CSS or tests by name.
   */
  groupKey?: string;
  /** Accessible name for the group (rendered as `aria-label`). */
  'aria-label'?: string;
  className?: string;
}

/**
 * Generic toolbar group — a `role="group"` flex container that arranges
 * `<ActionButton>`s (or any children) along the run it sits in: a column in a
 * vertical one, a row otherwise. The buttons inside draw as a palette's tools. No visual chrome beyond layout;
 * theming lives on the buttons.
 */
export function ToolGroup(props: ToolGroupProps) {
  const { children, columns, groupKey, 'aria-label': ariaLabel, size, className } = props;
  const { orientation } = useRun();
  const tiles = columns ? tiling(Children.count(children), { columns }) : null;
  const line = [s.line, orientation === 'horizontal' && s.horizontal];
  const cls = [s.group, ...(tiles ? [tiles.className] : line), className]
    .filter(Boolean).join(' ');
  const style = tiles?.style;
  return (
    <div className={cls} style={style} role="group" data-group={groupKey} aria-label={ariaLabel}>
      <FormScope form="palette">{holdScope(props, withControlSize(size, children))}</FormScope>
    </div>
  );
}
