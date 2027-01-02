import { type CSSProperties, useLayoutEffect, useState } from 'react';
import { watchResize } from '@weasel-js/react';
import { type EditorPrefs, type EditorSizeEdits, useEditorSize } from './editorPrefs';
import { fitPanes } from './fitPanes';

/** How far a drag may size each pane. The narrowest is also as far as a pane gives way to a narrow window. */
const PANE_RANGE = { structure: { min: 180, max: 640 }, attributes: { min: 220, max: 720 }, aside: { min: 120, max: 640 } } as const;

/** The narrowest the pane with no size of its own gets, which takes the room the others leave. */
const REST_MIN = 320;

/** A pane that may be resized: the size it is kept at, and how far a drag may take it. A `hidden` one takes no room. */
export interface SizedPane { size: EditorSizeEdits; range: { min: number; max: number }; hidden?: boolean }

/** A pane's width as its `ResizeHandle` takes it: what is on screen, and how far a drag can take it in the room there is. */
export type PaneWidth = EditorSizeEdits & { min: number; max: number };

/**
 * Fits an editor's resizable panes to its width, so each handle reports the width its pane has. The panes give way
 * to a narrow editor, down to the least a drag allows, and the ones dragged last give way last; the editor scrolls
 * only when they can give no more. `ref` goes on the editor's grid: a column for each pane and its handle, and one
 * no narrower than `--rest-min` for what is left.
 */
export function useFittedPanes<K extends string>(panes: Record<K, SizedPane>): { ref(el: HTMLElement | null): void; widths: Record<K, PaneWidth>; restMin: string } {
  const names = Object.keys(panes) as K[];
  const shown = names.filter((name) => !panes[name].hidden);
  const count = shown.length;
  const [editor, ref] = useState<HTMLElement | null>(null);
  const [room, setRoom] = useState(Infinity);
  const [dragged, setDragged] = useState<readonly K[]>([]);
  useLayoutEffect(() => {
    if (!editor) return;
    const measure = () => {
      // Nothing is laid out while it is hidden, and the widths it had still hold.
      if (editor.clientWidth === 0) return;
      const { columnGap, paddingLeft, paddingRight } = getComputedStyle(editor);
      const handles = [...editor.querySelectorAll<HTMLElement>(':scope > [role="separator"][aria-orientation="vertical"]')];
      setRoom(editor.clientWidth - REST_MIN - 2 * count * (parseFloat(columnGap) || 0)
        - parseFloat(paddingLeft) - parseFloat(paddingRight) - handles.reduce((sum, handle) => sum + handle.offsetWidth, 0));
    };
    measure();
    return watchResize(editor, measure);
  }, [editor, count]);

  const fitted = fitPanes(room, shown.map((name) => ({ want: panes[name].size.value, min: panes[name].range.min })),
    dragged.map((name) => shown.indexOf(name)).filter((i) => i >= 0));
  const least = shown.reduce((sum, name) => sum + panes[name].range.min, 0);
  const widths = Object.fromEntries(names.map((name) => {
    const { size, range } = panes[name];
    return [name, {
      value: fitted[shown.indexOf(name)] ?? size.value,
      min: range.min,
      max: Math.max(range.min, Math.min(range.max, Math.floor(room - least + range.min))),
      onInput: (next: number) => {
        setDragged((order) => (order[0] === name ? order : [name, ...order.filter((other) => other !== name)]));
        size.onInput(next);
      },
      onChange: size.onChange,
    }];
  })) as Record<K, PaneWidth>;
  return { ref, widths, restMin: `${REST_MIN}px` };
}

/** The width of each of the asset editor's resizable panes, kept in `prefs`, and the ref and style that lay them out.
 *  `list` says the sidebar is shown, and takes its share of the room. */
export function usePaneWidths(prefs: EditorPrefs | undefined, list: boolean) {
  const structure = { size: useEditorSize('structureWidth', prefs, PANE_RANGE.structure), range: PANE_RANGE.structure };
  const attributes = { size: useEditorSize('attributesWidth', prefs, PANE_RANGE.attributes), range: PANE_RANGE.attributes };
  const aside = { size: useEditorSize('sidebarWidth', prefs, PANE_RANGE.aside), range: PANE_RANGE.aside, hidden: !list };
  const { ref, widths, restMin } = useFittedPanes({ structure, attributes, aside });
  const style = {
    '--structure-w': `${widths.structure.value}px`, '--attributes-w': `${widths.attributes.value}px`, '--aside-w': `${widths.aside.value}px`, '--rest-min': restMin,
  } as CSSProperties;
  return { ...widths, ref, style };
}
