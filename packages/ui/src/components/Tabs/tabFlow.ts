import { createContext, type KeyboardEvent } from 'react';

export type TabAxis = 'horizontal' | 'vertical';

export interface TabFlow {
  curved: boolean;
  writingMode: string;
  direction: string;
}

interface TabLayout {
  layout: TabAxis;
  keyboard: TabAxis;
  followsWriting: boolean;
  reverse: boolean;
  report(flow: TabFlow): void;
}

export const TabLayoutContext = createContext<TabLayout | null>(null);

export function tabAxes(authored: TabAxis, flow: TabFlow, localeDirection: 'rtl' | 'ltr') {
  if (flow.curved) return { layout: 'horizontal', keyboard: 'horizontal', followsWriting: false, reverse: false } as const;
  const writingMode = flow.writingMode;
  const vertical = /^(vertical|sideways|tb)/.test(writingMode);
  const rtl = (flow.direction || localeDirection) === 'rtl';
  const inline = authored === 'horizontal';
  const keyboard: TabAxis = inline === vertical ? 'vertical' : 'horizontal';
  const backward = inline ? rtl !== (writingMode === 'sideways-lr') : vertical && !writingMode.endsWith('-lr');
  return { layout: authored, keyboard, followsWriting: vertical, reverse: backward !== (keyboard === 'horizontal' && localeDirection === 'rtl') };
}

export function tabKeyHandler(
  handle: (event: KeyboardEvent<HTMLDivElement>) => void, { keyboard, followsWriting, reverse }: TabLayout,
): (event: KeyboardEvent<HTMLDivElement>) => void {
  return (event) => {
    const { key } = event;
    const previous = keyboard === 'horizontal' ? 'ArrowLeft' : 'ArrowUp';
    const next = keyboard === 'horizontal' ? 'ArrowRight' : 'ArrowDown';
    if (key !== previous && key !== next) {
      if (!followsWriting || !key.startsWith('Arrow')) handle(event);
      return;
    }
    if (!reverse) {
      handle(event);
      return;
    }
    handle({
      ...event, key: key === previous ? next : previous,
      preventDefault: () => event.preventDefault(),
      stopPropagation: () => event.stopPropagation(),
    });
  };
}
