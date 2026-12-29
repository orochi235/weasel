import { Component, type ReactNode, type RefObject } from 'react';
import { activeNear, focusIsNowhere } from '../../focusNear';
import { BAR_ITEM, BAR_MORE } from './barMarks';
import type { BarFold } from './useBarFold';
import { controlsOf } from './useReorderShortcuts';

interface Props {
  root: RefObject<HTMLElement | null>;
  fold: Pick<BarFold, 'rest' | 'line' | 'open'>;
  layer: () => HTMLElement;
  children: ReactNode;
}

type Handoff = { more: true } | { more: false; keys: readonly string[]; control?: HTMLElement };

const moreButton = (root: HTMLElement) => root.querySelector<HTMLElement>(`:scope > [${BAR_MORE}] button`);

/** Carries focus across the DOM moves made by a fold. */
export class BarFoldFocus extends Component<Props, object, Handoff | null> {
  getSnapshotBeforeUpdate({ fold: before }: Props): Handoff | null {
    const { fold, layer, root: { current: root } } = this.props;
    if (!root) return null;
    const active = activeNear(root);
    if (!active) return null;
    const slot = active.closest(`[${BAR_ITEM}]`);
    const key = slot?.getAttribute(BAR_ITEM);
    if (slot?.parentElement === root && fold.rest.some((item) => item.key === key)) {
      return { more: true };
    }
    if (before.rest.length === 0 || fold.rest.length !== 0) return null;
    const returned = fold.line.filter((item) => before.rest.some((old) => old.key === item.key));
    if (key && before.open && layer().contains(active) && returned.some((item) => item.key === key)) {
      return { more: false, keys: [key], control: active as HTMLElement };
    }
    return active === moreButton(root) ? { more: false, keys: returned.map((item) => item.key) } : null;
  }

  componentDidUpdate(_props: Props, _state: object, handoff: Handoff | null): void {
    const { root: { current: root } } = this.props;
    if (!root || !handoff || !focusIsNowhere(root)) return;
    if (handoff.more) {
      moreButton(root)?.focus();
      return;
    }
    const slots = [...root.children];
    for (const key of handoff.keys) {
      const slot = slots.find((el) => el.getAttribute(BAR_ITEM) === key);
      if (!slot) continue;
      const control = handoff.control && slot.contains(handoff.control)
        ? handoff.control
        : controlsOf(slot).find((el) => !el.matches(':disabled'));
      if (control) { control.focus(); return; }
    }
  }

  render(): ReactNode { return this.props.children; }
}
