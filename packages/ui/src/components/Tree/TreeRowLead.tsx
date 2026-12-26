import { isInControlWithin, modHeld, pressedElementOf } from '@weasel-js/gestures';
import type { HTMLAttributes, MouseEvent, ReactNode } from 'react';
import { drawsNothing } from '../../drawsNothing';
import { DisclosureMark } from '../Disclosure';
import s from './Tree.module.css';

interface Props {
  foldBy: 'twisty' | 'leading';
  branch: boolean;
  open: boolean;
  leading: ReactNode;
  /** `all`: the click held Cmd (Ctrl off Apple platforms) or Shift, which folds every branch with this one. */
  onToggle(all: boolean): void;
}

const keepToMark = (e: MouseEvent): void => {
  e.stopPropagation();
  e.preventDefault();
};

/** A fold mark's click folds and does nothing else: it activates no row, selects none, and follows no link the row
 *  is, by any button. */
function foldMark(onToggle: (all: boolean) => void) {
  return {
    'data-tree-twisty': '',
    onClick: (e: MouseEvent) => {
      keepToMark(e);
      onToggle(modHeld(e) || e.shiftKey);
    },
    onAuxClick: keepToMark,
  };
}

/** What stands before a row's label: the fold mark in its gutter, and the row's `leading`. Only a branch's mark is
 *  marked `data-tree-twisty`, the part of a row a drag does not start from. */
export function TreeRowLead({ foldBy, branch, open, leading, onToggle }: Props) {
  if (foldBy === 'leading' && branch) {
    // A branch with no glyph of its own folds by the mark a twisty would draw.
    return (
      <span className={s.leading} data-open={open ? '' : undefined} {...foldMark(onToggle)}>
        {drawsNothing(leading) ? <DisclosureMark open={open} /> : leading}
      </span>
    );
  }
  return (
    <>
      {foldBy === 'twisty' && (
        <span className={s.twisty} aria-hidden="true" {...(branch ? foldMark(onToggle) : {})}>
          {branch && <DisclosureMark open={open} />}
        </span>
      )}
      {!drawsNothing(leading) && <span className={s.leading}>{leading}</span>}
    </>
  );
}

/** Marks a linked row's link. */
const LINK_ATTR = 'data-tree-link';

/** What a press on `target` in a row must not cross to be the row's own: the row's box, or the link inside it. */
export const pressBoundary = (target: Element, rowBox: Element): Element => target.closest(`[${LINK_ATTR}]`) ?? rowBox;

interface LinkProps extends Omit<HTMLAttributes<HTMLAnchorElement>, 'onClick'> {
  /** Undefined on a disabled row, whose link stays the same element with nowhere to go. */
  href: string | undefined;
  /** A click the row takes as its own. */
  onPress(e: MouseEvent<HTMLElement>): void;
}

/**
 * A linked row's link: a tree row's whole box, or in a treegrid what its first cell holds, beside the controls and not
 * around them. It leaves a click with Cmd, Ctrl or Alt to the browser. It is out of the tab order, and a click the row
 * takes focuses the row, which would otherwise lose focus to the link.
 */
export function TreeRowLink({ href, onPress, ...props }: LinkProps) {
  const onClick = (e: MouseEvent<HTMLElement>) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.altKey || isInControlWithin(pressedElementOf(e.nativeEvent), e.currentTarget)) return;
    e.preventDefault();
    e.currentTarget.closest<HTMLElement>('[role="row"], [role="treeitem"]')?.focus();
    onPress(e);
  };
  return <a {...props} {...{ [LINK_ATTR]: '' }} href={href} tabIndex={-1} onClick={onClick} />;
}
