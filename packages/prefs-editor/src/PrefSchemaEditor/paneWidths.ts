import type { CSSProperties } from 'react';
import { useEditorSize, type EditorPrefs } from './editorPrefs';

/** How far a drag may size each pane. */
export const PANE_RANGE = { structure: { min: 180, max: 640 }, attributes: { min: 220, max: 720 }, aside: { min: 120, max: 640 } } as const;

/** The width of each of the asset editor's resizable panes, kept in `prefs`, and the style that lays them out. */
export function usePaneWidths(prefs: EditorPrefs | undefined) {
  const structure = useEditorSize('structureWidth', prefs, PANE_RANGE.structure);
  const attributes = useEditorSize('attributesWidth', prefs, PANE_RANGE.attributes);
  const aside = useEditorSize('sidebarWidth', prefs, PANE_RANGE.aside);
  const style = { '--structure-w': `${structure.value}px`, '--attributes-w': `${attributes.value}px`, '--aside-w': `${aside.value}px` } as CSSProperties;
  return { structure, attributes, aside, style };
}
