import { createElement, useId, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react';
import { Disclosure } from '../../Disclosure';
import { drawn } from '../../MotifFrame/root';
import s from '../Properties.module.css';

/** The props every container in the family folds by. */
export interface CollapseProps {
  /**
   * Give the title a twisty that folds the contents away. Implied by any of
   * the three props below, so it is only needed for a container that starts
   * open and keeps its own state.
   */
  collapsible?: boolean;
  /** Start folded. Read once; the container owns the state from then on. */
  defaultCollapsed?: boolean;
  /**
   * Folded or not, as the consumer holds it. Given, the container keeps no
   * state of its own and every toggle arrives at `onCollapsedChange` instead —
   * which is what a panel that remembers its sections past a reload needs.
   */
  collapsed?: boolean;
  onCollapsedChange?: (next: boolean) => void;
  /**
   * When the twisty shows. `'folded'` hides it while the contents are open:
   * a press on the title folds them, and the twisty is still reached by
   * keyboard, showing while it holds focus. A panel's trails its header, so
   * the title never moves, and holds no room while hidden unless the header
   * has `actions`, which it then stands after; a section's or a group's stays
   * where its heading puts it and keeps its room. An untitled
   * container keeps its twisty shown, having no title to press. Default
   * `'always'`.
   */
  twisty?: 'always' | 'folded';
}

/** Whether a container folds, whether it is folded now, and the toggle its twisty calls. */
export function useCollapse({ collapsible, defaultCollapsed, collapsed, onCollapsedChange, twisty }: CollapseProps): Fold {
  const id = useId();
  const [own, setOwn] = useState(defaultCollapsed ?? false);
  const folds =
    collapsible ??
    (defaultCollapsed !== undefined || collapsed !== undefined || onCollapsedChange !== undefined);
  const folded = folds && (collapsed ?? own);
  const toggle = (): void => {
    if (collapsed === undefined) setOwn(!folded);
    onCollapsedChange?.(!folded);
  };
  return {
    folds,
    folded,
    toggle,
    titleFolds: twisty === 'folded',
    quiet: folds && !folded && twisty === 'folded',
    control: { 'aria-expanded': !folded, 'aria-controls': id, onClick: toggle },
    body: { id, hidden: folded },
  };
}

/**
 * `useCollapse` for a container drawn with `title`. `twisty="folded"` hides the
 * twisty because the title folds in its place, so an untitled container keeps
 * its twisty shown: otherwise nothing a pointer can press would fold it.
 */
export function useTitledCollapse(props: CollapseProps, title: ReactNode): Fold {
  return useCollapse(drawn(title) ? props : { ...props, twisty: 'always' });
}

/** What `useCollapse` answers: whether the container folds, its state, and its toggle. */
export interface Fold {
  folds: boolean;
  folded: boolean;
  toggle: () => void;
  /** The twisty is hidden for now, and the title folds in its place. */
  quiet: boolean;
  titleFolds: boolean;
  /** For a `<button>` that folds the container: its state for a screen reader, and the toggle. */
  control: { 'aria-expanded': boolean; 'aria-controls': string; onClick: () => void };
  /** For the element holding the contents: the id `control` names, and whether it is hidden. */
  body: { id: string; hidden: boolean };
}

/** The class a container's twisty takes. */
export function twistyClass(fold: Fold): string {
  return fold.quiet ? `${s.foldTwisty} ${s.foldTwistyQuiet}` : s.foldTwisty;
}

/** What a press on a title's own control lands on: it does its own thing, and folds nothing. */
const INTERACTIVE =
  'a[href], button, input, select, textarea, label, summary, [contenteditable]:not([contenteditable="false"]), ' +
  '[role="button"], [role="link"], [role="checkbox"], [role="switch"], [role="menuitem"], [role="tab"], ' +
  '[role="option"], [role="radio"], [role="slider"], [role="spinbutton"], [role="combobox"], [role="textbox"], ' +
  '[tabindex]:not([tabindex="-1"])';

/** Whether the click on `wrapper` came from a control between its target and the wrapper. */
function fromControl(e: MouseEvent, wrapper: Element): boolean {
  for (let at = e.target instanceof Element ? e.target : null; at && at !== wrapper; at = at.parentElement) {
    if (at.matches(INTERACTIVE)) return true;
  }
  return false;
}

/**
 * A container's title, pressable while its twisty is hidden. A link or button in the title does its own thing and
 * folds nothing; keyboard activation arrives as a click, so it is answered the same way.
 */
export function foldTitle(title: ReactNode, fold: Fold): ReactNode {
  if (!fold.titleFolds) return title;
  const onClick = (e: ReactMouseEvent<HTMLSpanElement>): void => {
    if (e.currentTarget.contains(e.target as Node) && !fromControl(e.nativeEvent, e.currentTarget)) fold.toggle();
  };
  return createElement('span', fold.quiet ? { className: s.foldTitle, onClick } : undefined, title);
}

/**
 * A folding container's twisty, or nothing for one that does not fold. Named
 * by `title` when it is text, else by `fallback`.
 */
export function foldTwisty(fold: Fold, title: ReactNode, fallback = 'this section', className?: string): ReactNode {
  if (!fold.folds) return undefined;
  return createElement(Disclosure, {
    className: className ? `${twistyClass(fold)} ${className}` : twistyClass(fold),
    open: !fold.folded,
    onOpenChange: fold.toggle,
    label: typeof title === 'string' ? title : fallback,
    'aria-controls': fold.body.id,
  });
}
