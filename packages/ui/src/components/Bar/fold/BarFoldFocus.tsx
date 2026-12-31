import { Component, type ReactNode, type RefObject } from 'react';
import { activeNear, focusIsNowhere } from '../../../focusNear';
import { BAR_ITEM, BAR_MORE } from '../reorder/barMarks';
import type { BarFold } from './useBarFold';
import { controlsOf } from '../reorder/useReorderShortcuts';

interface Props {
  root: RefObject<HTMLElement | null>;
  fold: BarFold;
  menuLayer: () => HTMLElement;
  children: ReactNode;
}

interface Focused {
  root: HTMLElement;
  control: Element;
  key: string | null;
  from: 'line' | 'menu' | 'more';
}

const lineItems = (root: HTMLElement): Element[] => [...root.querySelectorAll(`:scope > [${BAR_ITEM}]`)];
const moreButton = (root: HTMLElement): HTMLElement | null => root.querySelector(`:scope > [${BAR_MORE}] button`);

/** The fold moves cell hosts during commit, so focus has to be read before those DOM moves. */
export class BarFoldFocus extends Component<Props, object, Focused | null> {
  private waiting: Focused | null = null;

  getSnapshotBeforeUpdate(previous: Props): Focused | null {
    const root = previous.root.current;
    const control = activeNear(root);
    if (!root || !control) return null;
    if (moreButton(root) === control) return { root, control, key: null, from: 'more' };
    const item = lineItems(root).find((slot) => slot.contains(control));
    if (item) return { root, control, key: item.getAttribute(BAR_ITEM), from: 'line' };
    if (!previous.fold.open) return null;
    const layer = previous.menuLayer();
    const active = activeNear(layer);
    if (!active || !layer.contains(active)) return null;
    return { root, control: active, key: active.closest(`[${BAR_ITEM}]`)?.getAttribute(BAR_ITEM) ?? null, from: 'menu' };
  }

  componentDidUpdate(previous: Props, _state: object, snapshot: Focused | null): void {
    const { fold } = this.props;
    const focused = snapshot ?? this.waiting;
    this.waiting = null;
    if (!focused || !focused.root.isConnected) return;
    const { root } = focused;
    if (!focusIsNowhere(root) && activeNear(root) !== focused.control) return;
    if (focused.from === 'line') {
      if (fold.rest.some((item) => item.key === focused.key)) {
        if (fold.open) fold.setOpen(false);
        moreButton(root)?.focus();
      } else if (!fold.settled && focusIsNowhere(root)) {
        this.waiting = focused;
      }
      return;
    }
    if (fold.rest.length > 0 || !focusIsNowhere(root)) return;
    const returned = new Set(previous.fold.rest.map((item) => item.key));
    const slots = lineItems(root).filter((item) => returned.has(item.getAttribute(BAR_ITEM)!));
    const preferred = slots.find((item) => item.getAttribute(BAR_ITEM) === focused.key);
    if (preferred?.contains(focused.control) && focused.control instanceof HTMLElement) {
      focused.control.focus();
      return;
    }
    (preferred ? controlsOf(preferred) : slots.flatMap(controlsOf)).find((el) => !el.matches(':disabled'))?.focus();
  }

  render(): ReactNode {
    return this.props.children;
  }
}
